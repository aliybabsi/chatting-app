import React, { useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
import { BarChart3, TrendingUp, TrendingDown, X, Settings } from "lucide-react"
import { PriceWidget } from './PriceWidget'
import { usePriceMessageSender } from './PriceMessageSender'

interface PriceSidebarProps {
  recipientAddress?: `0x${string}`
  className?: string
}

export function PriceSidebar({ recipientAddress, className = '' }: PriceSidebarProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [showSettings, setShowSettings] = useState(false)

  const priceMessages = usePriceMessageSender(
    recipientAddress || '0x0000000000000000000000000000000000000000',
    !!recipientAddress
  )

  return (
    <>
      {/* Mobile Trigger */}
      <Sheet open={isOpen} onOpenChange={setIsOpen}>
        <SheetTrigger asChild>
          <Button
            variant="outline"
            size="sm"
            className="fixed bottom-4 right-4 z-50 lg:hidden"
          >
            <BarChart3 className="w-4 h-4 mr-2" />
            Prices
          </Button>
        </SheetTrigger>
        <SheetContent side="right" className="w-full sm:w-96">
          <SheetHeader>
            <SheetTitle className="flex items-center gap-2">
              <BarChart3 className="w-5 h-5" />
              Crypto Prices
            </SheetTitle>
          </SheetHeader>
          <div className="mt-4">
            <PriceWidget />
            {recipientAddress && (
              <PriceMessageSettings
                isEnabled={priceMessages.isEnabled}
                onToggle={priceMessages.togglePriceMessages}
              />
            )}
          </div>
        </SheetContent>
      </Sheet>

      {/* Desktop Sidebar */}
      <div className={`hidden lg:block w-80 ${className}`}>
        <Card className="h-full">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <BarChart3 className="w-5 h-5" />
                Crypto Prices
              </CardTitle>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowSettings(!showSettings)}
              >
                <Settings className="w-4 h-4" />
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <PriceWidget />

            {/* Settings Panel */}
            {showSettings && (
              <Card className="border-dashed">
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm">Settings</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {recipientAddress ? (
                    <PriceMessageSettings
                      isEnabled={priceMessages.isEnabled}
                      onToggle={priceMessages.togglePriceMessages}
                    />
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      Connect to chat to enable price message notifications
                    </p>
                  )}

                  <div className="pt-2 border-t">
                    <p className="text-xs text-muted-foreground">
                      💡 Price updates are sent automatically every 8 hours
                    </p>
                  </div>
                </CardContent>
              </Card>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  )
}

/**
 * Price message settings component
 */
function PriceMessageSettings({
  isEnabled,
  onToggle
}: {
  isEnabled: boolean
  onToggle: () => void
}) {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium">Price Notifications</p>
          <p className="text-xs text-muted-foreground">
            Send price updates to chat
          </p>
        </div>
        <Button
          variant={isEnabled ? "default" : "outline"}
          size="sm"
          onClick={onToggle}
        >
          {isEnabled ? 'Enabled' : 'Disabled'}
        </Button>
      </div>

      <div className="flex items-center gap-2">
        <Badge variant={isEnabled ? "default" : "secondary"} className="text-xs">
          {isEnabled ? 'Active' : 'Inactive'}
        </Badge>
        {isEnabled && (
          <span className="text-xs text-muted-foreground">
            Every 8 hours
          </span>
        )}
      </div>
    </div>
  )
}

export default PriceSidebar