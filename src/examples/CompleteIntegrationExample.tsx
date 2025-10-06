/**
 * Complete integration example showing both messaging and price widgets
 * This demonstrates the full ENS Messenger with crypto price functionality
 */
import React, { useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { MessageSquare, BarChart3, Settings, Users } from "lucide-react"

// Import all our components and hooks
import  ChatWindow  from '../components/ChatWindow'
import { PriceWidget } from '../components/PriceWidget'
import { PriceSidebar } from '../components/PriceSidebar'
import { PriceMessageSender } from '../components/PriceMessageSender'
import { useAccount } from 'wagmi'
import { useENSResolution } from '../hooks/useENSResolution'
import { useMessageSigning } from '../hooks/useMessageSigning'
import { useMessageBatch } from '../hooks/useMessageBatch'
import { useChatMessages } from '../hooks/useChatMessages'
import { useL2Transaction } from '../hooks/useL2Transaction'
import { usePriceAutoUpdate } from '../hooks/usePriceAutoUpdate'

export function CompleteIntegrationExample() {
  const { address, isConnected } = useAccount()
  const [recipientInput, setRecipientInput] = useState('')
  const [recipientAddress, setRecipientAddress] = useState<`0x${string}` | null>(null)
  const [activeTab, setActiveTab] = useState('chat')

  // Initialize all hooks
  const ensResolution = useENSResolution()
  const messageSigning = useMessageSigning()
  const messageBatch = useMessageBatch()
  const l2Transaction = useL2Transaction()
  const autoUpdate = usePriceAutoUpdate()

  // Chat messages for the current recipient
  const chatMessages = useChatMessages(recipientAddress || undefined)

  // Handle recipient input changes
  React.useEffect(() => {
    if (recipientInput.trim()) {
      ensResolution.validateAndResolveRecipient(recipientInput.trim())
    } else {
      ensResolution.reset()
      setRecipientAddress(null)
    }
  }, [recipientInput])

  // Update recipient address when ENS resolution completes
  React.useEffect(() => {
    if (ensResolution.resolvedAddress) {
      setRecipientAddress(ensResolution.resolvedAddress)
    }
  }, [ensResolution.resolvedAddress])

  // Price message sender (only when we have a recipient)
  const priceMessages = recipientAddress ? (
    <PriceMessageSender
      recipientAddress={recipientAddress}
      enabled={true}
    />
  ) : null

  if (!isConnected) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-4">
        <Card className="max-w-md mx-auto">
          <CardContent className="p-6">
            <div className="text-center space-y-4">
              <MessageSquare className="w-12 h-12 mx-auto text-blue-500" />
              <h2 className="text-xl font-semibold">ENS Messenger</h2>
              <p className="text-muted-foreground">
                Connect your wallet to start messaging and view crypto prices
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
      <div className="container mx-auto p-4">
        {/* Header */}
        <div className="mb-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">ENS Messenger</h1>
              <p className="text-muted-foreground">
                Decentralized messaging with real-time crypto prices
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant={l2Transaction.isOnL2() ? "default" : "secondary"}>
                {l2Transaction.getL2Info()?.name || 'L1'}
              </Badge>
              <Badge variant="outline">
                Auto-update: {autoUpdate.isEnabled ? 'ON' : 'OFF'}
              </Badge>
            </div>
          </div>
        </div>

        {/* Main Content */}
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* Chat Section */}
          <div className="lg:col-span-3">
            <Tabs value={activeTab} onValueChange={setActiveTab}>
              <TabsList className="grid w-full grid-cols-3">
                <TabsTrigger value="chat" className="flex items-center gap-2">
                  <MessageSquare className="w-4 h-4" />
                  Chat
                </TabsTrigger>
                <TabsTrigger value="prices" className="flex items-center gap-2">
                  <BarChart3 className="w-4 h-4" />
                  Prices
                </TabsTrigger>
                <TabsTrigger value="settings" className="flex items-center gap-2">
                  <Settings className="w-4 h-4" />
                  Settings
                </TabsTrigger>
              </TabsList>

              <TabsContent value="chat" className="space-y-4">
                {/* Recipient Input */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">Start a Conversation</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      <div>
                        <Input
                          placeholder="Enter ENS name (e.g., vitalik.eth) or address"
                          value={recipientInput}
                          onChange={(e) => setRecipientInput(e.target.value)}
                        />
                        {ensResolution.isResolving && (
                          <p className="text-sm text-muted-foreground mt-1">
                            Resolving ENS name...
                          </p>
                        )}
                        {ensResolution.resolvedAddress && (
                          <p className="text-sm text-green-600 mt-1">
                            ✓ Resolved to: {ensResolution.resolvedAddress}
                          </p>
                        )}
                        {ensResolution.error && (
                          <p className="text-sm text-red-600 mt-1">
                            ✗ {ensResolution.error}
                          </p>
                        )}
                      </div>

                      {recipientAddress && (
                        <div className="space-y-2">
                          <Button
                            onClick={() => setActiveTab('chat')}
                            className="w-full"
                          >
                            Open Chat with {recipientInput}
                          </Button>

                          {/* Batch Status */}
                          {messageBatch.queuedMessages.length > 0 && (
                            <div className="p-3 bg-muted rounded-lg">
                              <div className="flex items-center justify-between text-sm">
                                <span>Messages queued: {messageBatch.queuedMessages.length}/50</span>
                                <Button
                                  size="sm"
                                  onClick={messageBatch.submitBatch}
                                  disabled={!messageBatch.getBatchStats().canSubmit}
                                >
                                  Submit Batch
                                </Button>
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>

                {/* Chat Window (when recipient is selected) */}
                {recipientAddress && (
                  <div className="h-[600px]">
                    <ChatWindow />
                  </div>
                )}
              </TabsContent>

              <TabsContent value="prices">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <PriceWidget />
                  <Card>
                    <CardHeader>
                      <CardTitle>Auto-Update Status</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="flex items-center justify-between">
                        <span>Status:</span>
                        <Badge variant={autoUpdate.isEnabled ? "default" : "secondary"}>
                          {autoUpdate.isEnabled ? 'Active' : 'Disabled'}
                        </Badge>
                      </div>
                      <div className="flex items-center justify-between">
                        <span>Next update:</span>
                        <span className="text-sm">
                          {autoUpdate.formatTimeRemaining(autoUpdate.timeUntilUpdate)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span>Updates sent:</span>
                        <span>{autoUpdate.updateCount}</span>
                      </div>
                      <Button
                        onClick={autoUpdate.triggerUpdate}
                        disabled={!autoUpdate.isEnabled}
                        className="w-full"
                      >
                        Trigger Update
                      </Button>
                    </CardContent>
                  </Card>
                </div>
              </TabsContent>

              <TabsContent value="settings">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Network Settings */}
                  <Card>
                    <CardHeader>
                      <CardTitle>Network Settings</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <p className="text-sm text-muted-foreground">
                        Choose your preferred network for messaging:
                      </p>
                      <div className="grid grid-cols-2 gap-2">
                        {l2Transaction.getAvailableL2s().map(network => (
                          <Button
                            key={network.id}
                            variant={network.isCurrent ? "default" : "outline"}
                            size="sm"
                            onClick={() => l2Transaction.switchToL2(network.id)}
                            disabled={!network.hasContract}
                          >
                            {network.name}
                          </Button>
                        ))}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        L2 networks offer lower fees and faster transactions
                      </p>
                    </CardContent>
                  </Card>

                  {/* Price Settings */}
                  <Card>
                    <CardHeader>
                      <CardTitle>Price Notifications</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span>Auto price updates:</span>
                        <Button
                          variant={autoUpdate.isEnabled ? "default" : "outline"}
                          size="sm"
                          onClick={autoUpdate.toggleAutoUpdate}
                        >
                          {autoUpdate.isEnabled ? 'Enabled' : 'Disabled'}
                        </Button>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        When enabled, crypto prices update automatically every 8 hours
                      </p>
                      {recipientAddress && (
                        <div className="pt-2 border-t">
                          <p className="text-sm font-medium">Chat Notifications</p>
                          <p className="text-xs text-muted-foreground">
                            Price updates are sent to your current chat
                          </p>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </div>
              </TabsContent>
            </Tabs>
          </div>

          {/* Sidebar */}
          <div className="lg:col-span-1">
            <PriceSidebar recipientAddress={recipientAddress} />
          </div>
        </div>

        {/* Hidden price message sender */}
        {priceMessages}
      </div>
    </div>
  )
}

export default CompleteIntegrationExample