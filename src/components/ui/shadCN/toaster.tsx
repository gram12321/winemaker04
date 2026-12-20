import { useEffect, useState } from "react"
import { Toast, ToastClose, ToastDescription, ToastProvider, ToastTitle, ToastViewport } from "./toast"
import { getToasts, toast } from "@/lib/utils/toast"
import { Button } from "./button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "./dropdown-menu"
import { useIsMobile, useNeedsTouchDisclosure } from "@/hooks/use-mobile"
import { Filter, Shield, VolumeX, BellOff, MoreVertical } from "lucide-react"
import { getTailwindClasses } from "@/lib/utils/colorMapping"
import { cn } from "@/lib/utils/utils"
import { UnifiedTooltip } from "./tooltip"

export function Toaster() {
  const compact = useIsMobile()
  const touch = useNeedsTouchDisclosure()
  const [toasts, setToasts] = useState(getToasts())
  
  // Update toasts when they change
  useEffect(() => {
    const interval = setInterval(() => {
      setToasts(getToasts())
    }, 100) // Check for toast updates every 100ms
    
    return () => clearInterval(interval)
  }, [])

  const handleBlockOrigin = (origin: string, userFriendlyOrigin?: string) => {
    // Import notification service dynamically to avoid circular dependency
    import('@/lib/services/core/notificationService').then(({ notificationService }) => {
      notificationService.blockNotificationOrigin(origin);
      toast({
        title: "Filter Added",
        description: `Notifications from ${userFriendlyOrigin || origin} will be blocked`,
        variant: "default"
      });
    });
  };

  const handleBlockCategory = (category: string) => {
    // Import notification service dynamically to avoid circular dependency
    import('@/lib/services/core/notificationService').then(({ notificationService }) => {
      notificationService.blockNotificationCategory(category);
      const capitalizedCategory = category.split(' ').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');
      toast({
        title: "Filter Added",
        description: `All ${capitalizedCategory} notifications will be blocked`,
        variant: "default"
      });
    });
  };

  const handleBlockOriginFromHistory = (origin: string, userFriendlyOrigin?: string) => {
    // Import notification service dynamically to avoid circular dependency
    import('@/lib/services/core/notificationService').then(({ notificationService }) => {
      notificationService.blockNotificationOrigin(origin, true);
      toast({
        title: "Filter Added",
        description: `Notifications from ${userFriendlyOrigin || origin} will be completely silenced`,
        variant: "default"
      });
    });
  };

  const handleBlockCategoryFromHistory = (category: string) => {
    // Import notification service dynamically to avoid circular dependency
    import('@/lib/services/core/notificationService').then(({ notificationService }) => {
      notificationService.blockNotificationCategory(category, true);
      const capitalizedCategory = category.split(' ').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');
      toast({
        title: "Filter Added",
        description: `All ${capitalizedCategory} notifications will be completely silenced`,
        variant: "default"
      });
    });
  };

  return (
    <ToastProvider>
      <ToastViewport />
      {toasts.map(function ({ id, title, description, action, origin, userFriendlyOrigin, category, ...props }) {
        // Get category colors for styling using new system
        const classes = getTailwindClasses(category || '');
        const filters = [
          ...(origin ? [
            { label: `Block notifications from ${userFriendlyOrigin || origin} (save to history)`, icon: Shield, run: () => handleBlockOrigin(origin, userFriendlyOrigin), color: 'hover:text-orange-600' },
            { label: `Completely silence notifications from ${userFriendlyOrigin || origin} (no history)`, icon: VolumeX, run: () => handleBlockOriginFromHistory(origin, userFriendlyOrigin), color: 'hover:text-red-600' },
          ] : []),
          ...(category ? [
            { label: `Block all ${category} notifications (save to history)`, icon: Filter, run: () => handleBlockCategory(category), color: 'hover:text-purple-600' },
            { label: `Completely silence all ${category} notifications (no history)`, icon: BellOff, run: () => handleBlockCategoryFromHistory(category), color: 'hover:text-red-600' },
          ] : []),
        ];
        
        return (
          <Toast 
            key={id} 
            {...props}
            className={cn(
              props.className,
              classes.background,
              classes.border,
              classes.text
            )}
          >
            <div className="grid min-w-0 gap-1 break-words">
              {title && <ToastTitle>{title}</ToastTitle>}
              {description && (
                <ToastDescription>{description}</ToastDescription>
              )}
            </div>
            <div className="flex items-center gap-1">
              {action}
              {filters.length > 0 && (compact || touch ? (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" className="size-11" aria-label="Notification filters">
                      <MoreVertical />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="z-[101] w-64 max-w-[90vw]">
                    {filters.map(({ label, run }) => (
                      <DropdownMenuItem key={label} onSelect={run} className="min-h-11">{label}</DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
              ) : filters.map(({ label, icon: Icon, run, color }) => (
                <UnifiedTooltip key={label} content={label}>
                  <Button variant="ghost" size="sm" onClick={run} aria-label={label}
                    className={cn("size-6 p-0 text-gray-500", color)}>
                    <Icon className="size-3" />
                  </Button>
                </UnifiedTooltip>
              )))}
              <ToastClose aria-label="Dismiss notification" className={compact || touch ? "flex size-10 items-center justify-center opacity-100" : undefined} />
            </div>
          </Toast>
        )
      })}
    </ToastProvider>
  )
}
