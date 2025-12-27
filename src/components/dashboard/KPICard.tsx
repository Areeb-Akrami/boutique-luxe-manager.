import { ReactNode } from "react";
import { cn, formatCurrency } from "@/lib/utils";
import { TrendingUp, TrendingDown } from "lucide-react";

interface KPICardProps {
  title: string;
  value: number;
  icon: ReactNode;
  trend?: {
    value: number;
    isPositive: boolean;
  };
  variant?: "default" | "success" | "warning" | "danger";
  delay?: number;
}

export function KPICard({ title, value, icon, trend, variant = "default", delay = 0 }: KPICardProps) {
  const variantStyles = {
    default: "from-gold/20 to-transparent",
    success: "from-green-500/20 to-transparent",
    warning: "from-yellow-500/20 to-transparent",
    danger: "from-red-500/20 to-transparent",
  };

  const iconStyles = {
    default: "text-gold bg-gold/20",
    success: "text-green-500 bg-green-500/20",
    warning: "text-yellow-500 bg-yellow-500/20",
    danger: "text-red-500 bg-red-500/20",
  };

  return (
    <div
      className={cn(
        "kpi-card animate-fade-up opacity-0",
        delay && `stagger-${delay}`
      )}
      style={{ animationDelay: `${delay * 0.1}s`, animationFillMode: "forwards" }}
    >
      <div className={cn(
        "absolute inset-0 bg-gradient-to-br opacity-50",
        variantStyles[variant]
      )} />
      
      <div className="relative z-10">
        <div className="flex items-start justify-between mb-4">
          <div className={cn(
            "w-12 h-12 rounded-xl flex items-center justify-center",
            iconStyles[variant]
          )}>
            {icon}
          </div>
          
          {trend && (
            <div className={cn(
              "flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium",
              trend.isPositive 
                ? "bg-green-500/20 text-green-500" 
                : "bg-red-500/20 text-red-500"
            )}>
              {trend.isPositive ? (
                <TrendingUp className="w-3 h-3" />
              ) : (
                <TrendingDown className="w-3 h-3" />
              )}
              {trend.value}%
            </div>
          )}
        </div>

        <p className="text-muted-foreground text-sm mb-1">{title}</p>
        <p className="text-2xl font-bold text-foreground">{formatCurrency(value)}</p>
      </div>
    </div>
  );
}
