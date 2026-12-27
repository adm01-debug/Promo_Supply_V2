import { buildCorsHeaders } from "../_shared/security.ts";
import {
  analisarContrato,
  ehErroDeContrato,
  respostaDeContrato,
} from "../_shared/contrato_erro.ts";
import { WebauthnAuthenticateContract } from "../_shared/contracts.ts";

const CONTRATO = { name: "webauthn-authenticate", version: "v1" };
const POR_PAGINA = 1000;
const MAX_PAGINAS = 10;
import { buildResponseHeaders } from "../_shared/http.ts";
import { checkRateLimit, rateLimitedResponse } from "../_shared/rate_limit.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { verifyAssertion } from "../_shared/webauthn_verify.ts";

function clientIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for") || "";
  return fwd.split(",")[0]?.trim() || req.headers.get("cf-connecting-ip") || "unknown";
}

function base64UrlEncode(buffer: Uint8Array | ArrayBuffer): string {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
}

function base64UrlDecode(str: string): Uint8Array {
  str = str.replace(/-/g, '+').replace(/_/g, '/');
  while (str.length % 4) str += '=';
  const binary = atob(str);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

Deno.serve(async (req) => {
  const cors = buildCorsHeaders(req);
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: cors });
  }
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'method_not_allowed' }), {
      status: 405,
      headers: buildResponseHeaders(cors),
    });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Em `finish` o `credential` era destruturado sem conferir (linha ~154):
    // ausente, virava TypeError e a resposta trazia "Cannot destructure
    // property ..." -- mensagem interna num 400.
    // deno-lint-ignore no-explicit-any
    const body: any = analisarContrato(
      WebauthnAuthenticateContract,
      await req.json().catch(() => ({})),
      CONTRATO,
    );
    const { action, credential } = body;
    // O GoTrue e o gatilho `trg_normalize_email` guardam o e-mail em minúsculas.
    const email = body.email.trim().toLowerCase();

    // Rate limit: mitiga brute-force / enumeração por IP+email
    const ip = clientIp(req);
    const rl = await checkRateLimit({
      identifier: `${ip}:${email.toLowerCase()}`,
      endpoint: `webauthn-auth:${action}`,
      maxRequests: action === 'start' ? 10 : 20,
      windowSeconds: 60,
    });
    if (!rl.allowed) return rateLimitedResponse(rl.retryAfterSeconds, cors);

    console.log(`WebAuthn authenticate action: ${action}`);

    const rpId = new URL(req.headers.get('origin') || 'https://localhost').hostname;

    if (action === 'start') {
      // Get user by email first
      // listUsers e paginado (50 por padrao): percorre ate achar o e-mail.
      let user;
      for (let pagina = 1; pagina <= MAX_PAGINAS && !user; pagina++) {
        const { data: userData, error: userError } = await supabase.auth.admin.listUsers({ page: pagina, perPage: POR_PAGINA });
        if (userError) break;
        user = userData.users.find(u => u.email === email);
        if (userData.users.length < POR_PAGINA) break;
      }
      if (!user) {
        // Don't reveal if user exists or not
        console.log('User not found for email:', email);
        throw new Error('Autenticação falhou');
      }

      // Get user's credentials
      const { data: credentials, error: credError } = await supabase
        .from('webauthn_credentials')
        .select('credential_id, transports')
        .eq('user_id', user.id);

      if (credError || !credentials || credentials.length === 0) {
        console.log('No credentials found for user');
        throw new Error('Nenhuma passkey registrada para este usuário');
      }

      // Generate authentication challenge
      const challengeBytes = new Uint8Array(32);
      crypto.getRandomValues(challengeBytes);
      const challenge = base64UrlEncode(challengeBytes);

      // Store challenge
      const { error: challengeError } = await supabase
        .from('webauthn_challenges')
        .insert({
          user_id: user.id,
          email: email,
          challenge: challenge,
          type: 'authentication',
          expires_at: new Date(Date.now() + 5 * 60 * 1000).toISOString(),
        });

      if (challengeError) {
        console.error('Error storing challenge:', challengeError);
        throw new Error('Failed to create authentication challenge');
      }

      const allowCredentials = credentials.map((cred) => ({
        id: cred.credential_id,
        type: 'public-key',
        transports: cred.transports || ['internal'],
      }));

      const options = {
        challenge: challenge,
        timeout: 60000,
        rpId: rpId,
        allowCredentials,
        userVerification: 'preferred',
      };

      console.log('Authentication options generated for:', email);

      return new Response(JSON.stringify({ options, userId: user.id }), {
        headers: buildResponseHeaders(cors),
      });
    }

    if (action === 'finish') {
      // Verify the challenge exists and hasn't expired
      const { data: challengeData, error: challengeError } = await supabase
        .from('webauthn_challenges')
        .select('*')
        .eq('email', email)
        .eq('type', 'authentication')
        .gt('expires_at', new Date().toISOString())
        .order('created_at', { ascending: false })
        .limit(1)
        .single();

      if (challengeError || !challengeData) {
        console.error('Challenge not found or expired:', challengeError);
        throw new Error('Authentication challenge expired');
      }

      // Parse the credential response
      const { id: credentialId, response: authResponse } = credential;

      // Verify the credential exists
      const { data: storedCred, error: credFetchError } = await supabase
        .from('webauthn_credentials')
        .select('*')
        .eq('credential_id', credentialId)
        .single();

      if (credFetchError || !storedCred) {
        console.error('Credential not found:', credFetchError);
        throw new Error('Credential not registered');
      }

      // Verify clientDataJSON
      const clientDataJSON = base64UrlDecode(authResponse.clientDataJSON);
      const clientData = JSON.parse(new TextDecoder().decode(clientDataJSON));
      
      if (clientData.challenge !== challengeData.challenge) {
        throw new Error('Challenge mismatch');
      }
      if (clientData.type !== 'webauthn.get') {
        throw new Error('Invalid credential type');
      }

      // SECURITY: a credencial precisa pertencer ao mesmo usuário que pediu o
      // challenge (evita usar o credential_id de outra conta).
      if (challengeData.user_id !== storedCred.user_id) {
        throw new Error('Credencial não pertence ao usuário do challenge');
      }

      // SECURITY: o link de sessao sai para o e-mail do pedido, entao ele tem de ser o da
      // conta dona da credencial. O e-mail gravado no challenge nao basta como prova.
      const { data: dono } = await supabase.auth.admin.getUserById(storedCred.user_id);
      if (dono?.user?.email?.toLowerCase() !== email) {
        throw new Error('Credencial não pertence a este e-mail');
      }

      if (typeof authResponse?.authenticatorData !== 'string' || typeof authResponse?.signature !== 'string') {
        throw new Error('Payload de passkey inválido');
      }

      // Verificação criptográfica da assinatura contra a chave pública registrada.
      const verification = await verifyAssertion({
        attestationObject: base64UrlDecode(storedCred.public_key),
        clientDataJSON,
        authenticatorData: base64UrlDecode(authResponse.authenticatorData),
        signature: base64UrlDecode(authResponse.signature),
        expectedChallenge: challengeData.challenge,
        expectedRpId: rpId,
        expectedOrigin: req.headers.get('origin'),
        storedCounter: storedCred.counter ?? 0,
      });

      const { error: counterError } = await supabase
        .from('webauthn_credentials')
        .update({
          counter: verification.signCount,
          last_used_at: new Date().toISOString(),
        })
        .eq('id', storedCred.id);
      if (counterError) {
        console.error('Error updating credential counter:', counterError);
        throw new Error('Falha ao atualizar credencial');
      }

      // Challenge é de uso único.
      await supabase.from('webauthn_challenges').delete().eq('id', challengeData.id);
      // Generate a custom access token for the user
      // Using magic link as a workaround since we've verified the user via passkey
      const { data: signInData, error: signInError } = await supabase.auth.admin.generateLink({
        type: 'magiclink',
        email: email,
        options: {
          redirectTo: '/',
        }
      });

      if (signInError) {
        console.error('Error generating sign in link:', signInError);
        throw new Error('Failed to create session');
      }

      // Extract the token from the link
      const hashedToken = signInData.properties?.hashed_token;
      const linkUrl = new URL(hashedToken ? 
        `${Deno.env.get('SUPABASE_URL')}/auth/v1/verify?token=${hashedToken}&type=magiclink` : 
        signInData.properties?.action_link || '');
      
      const token = linkUrl.searchParams.get('token') || hashedToken;

      console.log('WebAuthn authentication successful for:', email);

      // Log security event
      await supabase.rpc('log_security_event', {
        _user_id: storedCred.user_id,
        _event_type: 'webauthn_login',
        _event_description: 'User logged in via WebAuthn/Passkey',
        _severity: 'info',
      });

      return new Response(JSON.stringify({ 
        success: true,
        token: token,
        userId: storedCred.user_id,
        email: email,
        actionLink: signInData.properties?.action_link,
      }), {
        headers: buildResponseHeaders(cors),
      });
    }

    throw new Error('Invalid action');
  } catch (error: unknown) {
    if (ehErroDeContrato(error)) {
      return respostaDeContrato(error, crypto.randomUUID().slice(0, 8), cors);
    }
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error('WebAuthn authenticate error:', error);
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 400, headers: buildResponseHeaders(cors) }
    );
  }
});
