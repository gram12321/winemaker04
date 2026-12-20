import * as React from "react"
import * as TooltipPrimitive from "@radix-ui/react-tooltip"
import { Info } from "lucide-react"
import { cn, getColorClass, getBadgeColorClasses, formatNumber } from "@/lib/utils/utils"
import { Button } from "./button"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogTrigger } from "./dialog"
import { useIsMobile, useNeedsTouchDisclosure } from "@/hooks/use-mobile"


// =============================
// DESIGN TOKENS & STYLES
// =============================

export const tooltipStyles = {
  text: 'text-xs',
  title: 'font-semibold',
  subtitle: 'font-medium',
  muted: 'text-gray-300',
  warning: 'text-yellow-400',
  sectionDivider: 'border-t border-gray-600 pt-2',
  pillBase: 'px-1.5 py-0.5 rounded text-xs',
  pillPositive: 'bg-green-100 text-green-700',
  pillNegative: 'bg-red-100 text-red-600'
} as const;

// =============================
// TOOLTIP BUILDING BLOCKS
// =============================

export function TooltipSection({ title, children }: { title?: string; children: React.ReactNode }) {
  return (
    <div className="text-xs space-y-1 border-t first:border-t-0 border-gray-600 pt-2 first:pt-0">
      {title && <p className="font-medium">{title}</p>}
      <div className="space-y-1">{children}</div>
    </div>
  );
}

export function TooltipHeader({ title, description }: { title: string; description: string }) {
  return (
    <div>
      <p className={tooltipStyles.title}>{title}</p>
      <p className={tooltipStyles.muted}>{description}</p>
    </div>
  );
}

export function TooltipScrollableContent({ 
  children, 
  maxHeight = 'max-h-60',
  className
}: { 
  children: React.ReactNode; 
  maxHeight?: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'overflow-y-auto',
        maxHeight,
        'scrollbar-thin scrollbar-track-gray-800 scrollbar-thumb-gray-600 hover:scrollbar-thumb-gray-500',
        className
      )}
    >
      {children}
    </div>
  );
}

export function TooltipKeyValueList({
  items,
  title,
  showColors = false,
  className
}: {
  items: Array<{ label: string; value: React.ReactNode; rating?: number }>
  title?: string
  showColors?: boolean
  className?: string
}) {
  if (!items?.length) return null;
  return (
    <div className={cn(title ? 'border-t border-gray-600 pt-2' : undefined, className)}>
      {title && <p className={tooltipStyles.subtitle}>{title}</p>}
      <div className={cn(tooltipStyles.text, tooltipStyles.muted, 'space-y-1')}>
        {items.map((item, idx) => {
          const colorClass = showColors && item.rating !== undefined ? getColorClass(item.rating) : '';
          return (
            <p key={`${item.label}-${idx}`}>
              • {item.label}: <span className={colorClass}>{item.value}</span>
            </p>
          );
        })}
      </div>
    </div>
  );
}

export function TooltipPercentage({
  value,
  label,
  showSign = true,
  rating,
  className
}: {
  value: number
  label?: string
  showSign?: boolean
  rating?: number
  className?: string
}) {
  const percent = Math.abs(value * 100);
  const colorClass = rating !== undefined ? getColorClass(rating) : value < 0 ? 'text-red-400' : 'text-green-400';
  const sign = showSign && value !== 0 ? (value > 0 ? '+' : '-') : '';
  return (
    <div className={cn(tooltipStyles.sectionDivider, className)}>
      {label && <p className={tooltipStyles.subtitle}>{label}</p>}
      <p className={cn(tooltipStyles.text, colorClass)}>
        {sign}{formatNumber(percent, { smartDecimals: true })}%
      </p>
    </div>
  );
}

export function TooltipRow({ 
  label, 
  value, 
  valueRating,
  icon, 
  monospaced = false,
  badge = false,
  tone = 'default',
}: { 
  label?: string; 
  value: React.ReactNode; 
  valueRating?: number;
  icon?: React.ReactNode; 
  monospaced?: boolean;
  badge?: boolean;
  tone?: 'default' | 'danger';
}) {
  const colorClass = valueRating !== undefined ? getColorClass(valueRating) : '';
  const badgeClasses = badge && valueRating !== undefined ? getBadgeColorClasses(valueRating) : { bg: '', text: '' };
  const toneClasses = tone === 'danger'
    ? { label: 'text-red-300', value: 'text-red-200 font-medium' }
    : { label: '', value: '' };
  
  return (
    <div className="flex items-center justify-between gap-2">
      {label && <span className={cn(tooltipStyles.text, tooltipStyles.muted, toneClasses.label)}>{label}</span>}
      <span className={cn(
        tooltipStyles.text,
        colorClass,
        toneClasses.value,
        badge ? badgeClasses.bg : '',
        badge && valueRating !== undefined ? badgeClasses.text : '',
        badge && 'px-1.5 py-0.5 rounded text-xs',
        monospaced && 'font-mono'
      )}>
        {icon ? <span className="inline-flex items-center gap-1">{icon}{value}</span> : value}
      </span>
    </div>
  );
}

// =============================
// UTILITY COMPONENTS
// =============================

export function TooltipTitle({ children }: { children: React.ReactNode }) {
  return <p className={tooltipStyles.title}>{children}</p>;
}

export function TooltipText({ children }: { children: React.ReactNode }) {
  return <div className={tooltipStyles.text}>{children}</div>;
}

export function TooltipMuted({ children }: { children: React.ReactNode }) {
  return <p className={tooltipStyles.muted}>{children}</p>;
}

export function TooltipDivider({ children }: { children?: React.ReactNode }) {
  return <div className={tooltipStyles.sectionDivider}>{children}</div>;
}

export function TooltipPill({ value, positive }: { value: React.ReactNode; positive?: boolean }) {
  return (
    <span className={cn(tooltipStyles.pillBase, positive ? tooltipStyles.pillPositive : tooltipStyles.pillNegative)}>
      {value}
    </span>
  );
}

// =============================
// UNIFIED TOOLTIP
// =============================

export type UnifiedTooltipProps = {
  children: React.ReactNode;
  content: React.ReactNode;
  title?: string;
  side?: 'top' | 'right' | 'bottom' | 'left';
  sideOffset?: number;
  variant?: 'default' | 'panel';
  density?: 'normal' | 'compact';
  scrollable?: boolean;
  maxHeight?: string;
  className?: string;
  contentClassName?: string;
  triggerClassName?: string;
  /** Use only for a dedicated information button, never for a child with its own action. */
  triggerAsChild?: boolean;
  onOpen?: () => void;
  showMobileHint?: boolean;
  mobileHintVariant?: 'underline' | 'corner-dot';
};

const stopPropagation = (event: React.SyntheticEvent) => event.stopPropagation();

export const UnifiedTooltip = React.forwardRef<HTMLDivElement, UnifiedTooltipProps>(
  function UnifiedTooltip({
    children, content, title, side = 'top', sideOffset = 4, variant = 'panel',
    density = 'compact', scrollable = false, maxHeight = 'max-h-60',
    className, contentClassName, triggerClassName, triggerAsChild = false,
    onOpen, showMobileHint = true, mobileHintVariant,
  }, ref) {
    const narrow = useIsMobile();
    const touch = useNeedsTouchDisclosure();
    if (content == null || content === '') return <>{children}</>;

    const handleOpenChange = (open: boolean) => {
      if (open) onOpen?.();
    };
    const colors = variant === 'panel'
      ? 'bg-gray-900 text-white border border-gray-700 shadow-lg'
      : 'bg-primary text-primary-foreground';

    if (narrow || touch) {
      if (!showMobileHint) return <>{children}</>;
      // React events from a portalled dialog still bubble to the row containing it.
      // Keep that boundary around the disclosure only, not the original action.
      return (
        <div
          ref={ref}
          data-tooltip-trigger="true"
          className={cn(triggerClassName, 'inline-flex min-w-0 max-w-full items-center align-middle')}
        >
          {!triggerAsChild && children}
          <span className="contents" onClick={stopPropagation} onKeyDown={stopPropagation} onMouseDown={stopPropagation}>
            <Dialog onOpenChange={handleOpenChange}>
              <DialogTrigger asChild onPointerDown={stopPropagation}>
                {triggerAsChild ? children : (
                  <Button
                    type="button" variant="ghost" size="icon"
                    aria-label={title ? `More information about ${title}` : 'More information'}
                    className={cn(
                      'size-11 shrink-0 rounded-full text-current opacity-80 hover:opacity-100 lg:size-8',
                      mobileHintVariant === 'corner-dot' && 'max-lg:size-9'
                    )}
                  >
                    <Info aria-hidden="true" />
                  </Button>
                )}
              </DialogTrigger>
              <DialogContent
                className={cn('max-h-[80dvh] max-w-sm gap-2 text-left', colors, className, contentClassName)}
              >
                <DialogHeader className="pr-8 text-left">
                  <DialogTitle>{title || 'More information'}</DialogTitle>
                  <DialogDescription className="sr-only">
                    {title ? `Details about ${title}` : 'Additional information'}
                  </DialogDescription>
                </DialogHeader>
                <div className="min-w-0 break-words text-sm leading-relaxed">{content}</div>
              </DialogContent>
            </Dialog>
          </span>
        </div>
      );
    }

    // Radix composes focus/hover handlers onto the child without replacing its action.
    const child = React.isValidElement<React.HTMLAttributes<HTMLElement>>(children) && children.type !== React.Fragment
      ? children
      : <span>{children}</span>;
    const trigger = React.cloneElement(child, {
      tabIndex: child.props.tabIndex ?? 0,
      className: cn(child.props.className, triggerClassName, 'focus-visible:ring-2 focus-visible:ring-ring'),
    });

    return (
      <TooltipPrimitive.Provider>
        <TooltipPrimitive.Root onOpenChange={handleOpenChange}>
          <TooltipPrimitive.Trigger asChild>{trigger}</TooltipPrimitive.Trigger>
          <TooltipPrimitive.Portal>
            <TooltipPrimitive.Content
              ref={ref}
              side={side}
              sideOffset={sideOffset}
              className={cn(
                "z-[110] rounded-md text-xs animate-in fade-in-0 zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 origin-[--radix-tooltip-content-transform-origin]",
                density === 'compact' ? 'px-2 py-1' : 'px-3 py-1.5',
                colors,
                scrollable && cn('overflow-y-auto', maxHeight, 'scrollbar-styled'),
                contentClassName
              )}
            >
              {content}
            </TooltipPrimitive.Content>
          </TooltipPrimitive.Portal>
        </TooltipPrimitive.Root>
      </TooltipPrimitive.Provider>
    );
  }
);
