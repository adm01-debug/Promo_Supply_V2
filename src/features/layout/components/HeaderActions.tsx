import { memo, lazy, Suspense } from "react";
import { useLocation } from "react-router-dom";

const DependencyHealthBadge = lazy(() => import("@/components/admin/DependencyHealthBadge"));
import { RealNotificationCenter } from "./RealNotificationCenter";
import { SLASettingsPanel } from "./SLASettingsPanel";
import { UserMenu } from "./UserMenu";
import { ThemeToggle } from "./ThemeToggle";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { AccessibilityPanelContent } from "@/components/accessibility/AdvancedAccessibility";
import { FeedbackSettingsPanel } from "@/components/settings/FeedbackSettingsPanel";
import { EmpresaSelector } from "@/features/empresas";
import { Keyboard, HelpCircle, Command, Settings2, Accessibility, MoreHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

interface HeaderActionsProps {
  onOpenCommandPalette: () => void;
  onRestartTour: () => void;
}

export const HeaderActions = memo(({ onOpenCommandPalette, onRestartTour }: HeaderActionsProps) => {
  const location = useLocation();
  const isDashboard = location.pathname === '/dashboard' || location.pathname === '/';

  const acoesSecundarias = (
    <>
      <Suspense fallback={null}>
        <DependencyHealthBadge />
      </Suspense>

      <Popover>
        <Tooltip>
          <TooltipTrigger asChild>
            <PopoverTrigger asChild>
              <Button 
                variant="ghost" 
                size="icon" 
                className="hidden md:flex hover:bg-muted/80 rounded-full transition-all active:scale-90" 
                aria-label="Configurações de acessibilidade"
              >
                <Accessibility className="w-4 h-4" />
              </Button>
            </PopoverTrigger>
          </TooltipTrigger>
          <TooltipContent className="bg-foreground text-background font-bold text-[10px] uppercase tracking-widest">
            <p>Acessibilidade</p>
          </TooltipContent>
        </Tooltip>
        <PopoverContent className="w-96 p-4 max-h-[70vh] overflow-y-auto" align="end">
          <AccessibilityPanelContent />
        </PopoverContent>
      </Popover>

      <Popover>
        <Tooltip>
          <TooltipTrigger asChild>
            <PopoverTrigger asChild>
              <Button variant="ghost" size="icon" className="hidden md:flex" aria-label="Configurações de feedback">
                <Settings2 className="w-4 h-4" />
              </Button>
            </PopoverTrigger>
          </TooltipTrigger>
          <TooltipContent><p>Som e vibração</p></TooltipContent>
        </Tooltip>
        <PopoverContent className="w-80 p-0 max-h-[var(--radix-popover-content-available-height)] overflow-y-auto" align="end">
          <FeedbackSettingsPanel />
        </PopoverContent>
      </Popover>

      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => window.dispatchEvent(new CustomEvent('show-keyboard-shortcuts'))}
            className="hidden md:flex hover:bg-muted/80 rounded-full transition-all active:scale-90"
            aria-label="Atalhos de teclado"
          >
            <Keyboard className="w-4 h-4" />
          </Button>
        </TooltipTrigger>
        <TooltipContent className="bg-foreground text-background font-bold text-[10px] uppercase tracking-widest">
          <p>Atalhos de teclado (Shift + ?)</p>
        </TooltipContent>
      </Tooltip>

      {isDashboard && (
        <Tooltip>
          <TooltipTrigger asChild>
            <Button 
              variant="ghost" 
              size="icon" 
              onClick={onRestartTour} 
              className="hidden md:flex hover:bg-muted/80 rounded-full transition-all active:scale-90" 
              aria-label="Ver tour de introdução"
            >
              <HelpCircle className="w-4 h-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent className="bg-foreground text-background font-bold text-[10px] uppercase tracking-widest">
            <p>Ver tutorial do sistema</p>
          </TooltipContent>
        </Tooltip>
      )}
    </>
  );

  return (
    <div className="flex shrink-0 items-center gap-1 sm:gap-2 md:@max-[44rem]/cabecalho:shrink md:@max-[44rem]/cabecalho:flex-wrap md:@max-[44rem]/cabecalho:justify-end">
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="outline"
            size="sm"
            onClick={onOpenCommandPalette}
            data-tour="global-search"
            className="hidden md:flex items-center gap-2 text-muted-foreground hover:text-foreground hover:bg-muted/50 rounded-lg transition-all active:scale-[0.98]"
            aria-label="Abrir Command Palette"
          >
            <span className="inline-flex items-center gap-1.5">
              <Command className="w-4 h-4" />
              <span className="text-xs font-medium md:@max-[110rem]/cabecalho:hidden">Buscar...</span>
              <kbd className="pointer-events-none inline-flex h-5 select-none items-center gap-1 rounded border bg-muted px-1.5 font-mono text-[9px] font-bold text-muted-foreground/70 uppercase md:@max-[110rem]/cabecalho:hidden">
                <span className="text-[10px]">⌘</span>K
              </kbd>
            </span>
          </Button>
        </TooltipTrigger>
        <TooltipContent className="bg-foreground text-background font-bold text-[10px] uppercase tracking-widest">
          <p>Busca rápida (Ctrl+K / ⌘K)</p>
        </TooltipContent>
      </Tooltip>

      <ThemeToggle />
      <LanguageSwitcher />
      <EmpresaSelector className="hidden md:inline-flex" />

      {/* Em cabeçalho estreito (notebook) as ações secundárias vão para "Mais ações"; sem isso a
          fileira passa da janela e o overflow-x-hidden do MainLayout corta as últimas. */}
      <div className="contents md:@max-[94rem]/cabecalho:hidden">{acoesSecundarias}</div>
      {/* key: fecha o menu quando um item dele troca de rota (selo de CI). */}
      <Popover key={location.pathname}>
        <PopoverTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="hidden md:@max-[94rem]/cabecalho:inline-flex"
            aria-label="Mais ações"
            title="Mais ações"
          >
            <MoreHorizontal className="w-4 h-4" />
          </Button>
        </PopoverTrigger>
        {/* Foco no próprio menu: no primeiro botão ele abriria a dica por cima da tela. */}
        <PopoverContent
          className="flex w-auto items-center gap-2 p-2"
          align="end"
          onOpenAutoFocus={(evento) => {
            evento.preventDefault();
            (evento.currentTarget as HTMLElement).focus();
          }}
        >
          {acoesSecundarias}
        </PopoverContent>
      </Popover>

      <div data-tour="notifications">
        <RealNotificationCenter />
      </div>
      <SLASettingsPanel />

      <div className="pl-2 ml-1 sm:pl-3 sm:ml-2 border-l border-border/50">
        <UserMenu />
      </div>
    </div>
  );
});

HeaderActions.displayName = 'HeaderActions';
