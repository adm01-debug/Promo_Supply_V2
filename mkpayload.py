import json, io
body = open(r'C:\Users\Joaquim Ataides\.copilot\chats\2026-11-11\copilot-ref-kind-pr-target-id-adm01-debu-6a7e6690\kickoff\clone2\pr_body2.md', encoding='utf-8').read()
payload = {
 'title': 'fix(audit): allowlist da política Authenticated can view versions de entity_versions',
 'head': 'claude/fix-allowlist-entity-versions-261119-0750',
 'base': 'main',
 'body': body,
}
open(r'C:\Users\Joaquim Ataides\.copilot\chats\2026-11-11\copilot-ref-kind-pr-target-id-adm01-debu-6a7e6690\kickoff\clone2\pr_payload.json', 'w', encoding='utf-8').write(json.dumps(payload, ensure_ascii=False))
print('payload:', len(open(r'C:\Users\Joaquim Ataides\.copilot\chats\2026-11-11\copilot-ref-kind-pr-target-id-adm01-debu-6a7e6690\kickoff\clone2\pr_payload.json',encoding='utf-8').read()), 'bytes')