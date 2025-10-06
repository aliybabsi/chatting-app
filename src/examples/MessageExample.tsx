/**
 * Example component demonstrating the L2 messaging system
 * This shows how to integrate all the messaging hooks together
 */
import React, { useState, useEffect } from 'react'
import { useAccount, useReadContract } from 'wagmi'
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Loader2, Send, CheckCircle, AlertCircle } from "lucide-react"

// Import our messaging hooks
import { useMessageSigning } from '@/hooks/useMessageSigning'
import { useMessageBatch } from '@/hooks/useMessageBatch'
import { useChatMessages, ChatMessage } from '@/hooks/useChatMessages'
import { useL2Transaction } from '@/hooks/useL2Transaction'
import { useENSResolution } from '@/hooks/useENSResolution'
import { MESSAGE_CONTRACT_ADDRESSES, MESSAGE_CONTRACT_ABI } from '@/config/messageContract'

export function MessageExample() {
  const { address, isConnected } = useAccount()
  const [recipientInput, setRecipientInput] = useState('')
  const [messageContent, setMessageContent] = useState('')
  const [recipientAddress, setRecipientAddress] = useState<`0x${string}` | null>(null)

  // Initialize all our hooks
  const messageSigning = useMessageSigning()
  const messageBatch = useMessageBatch()
  const l2Transaction = useL2Transaction()
  const ensResolution = useENSResolution()
  const chatMessages = useChatMessages(recipientAddress || undefined)

  // Get user nonce from contract
  const { data: userNonce } = useReadContract({
    address: MESSAGE_CONTRACT_ADDRESSES[l2Transaction.currentChainId],
    abi: MESSAGE_CONTRACT_ABI,
    functionName: 'getNonce',
    args: address ? [address] : undefined,
    query: {
      enabled: !!address && l2Transaction.isOnL2(),
    },
  })

  // Handle recipient input changes
  useEffect(() => {
    if (recipientInput.trim()) {
      ensResolution.validateAndResolveRecipient(recipientInput.trim())
    } else {
      ensResolution.reset()
      setRecipientAddress(null)
    }
  }, [recipientInput])

  // Update recipient address when ENS resolution completes
  useEffect(() => {
    if (ensResolution.resolvedAddress) {
      setRecipientAddress(ensResolution.resolvedAddress)
    }
  }, [ensResolution.resolvedAddress])

  // Handle sending a message
  const handleSendMessage = async () => {
    if (!address || !recipientAddress || !messageContent.trim() || !userNonce) {
      return
    }

    // Sign the message
    const signedMessage = await messageSigning.signMessageAsync(
      recipientAddress,
      messageContent.trim(),
      userNonce
    )

    if (signedMessage) {
      // Add to pending messages for optimistic UI
      chatMessages.addPendingMessage(signedMessage)

      // Queue for batch submission
      messageBatch.queueMessage(signedMessage)

      // Clear input
      setMessageContent('')
    }
  }

  // Get conversation messages
  const conversationMessages = recipientAddress
    ? chatMessages.getConversationMessages(recipientAddress)
    : []

  // Get batch statistics
  const batchStats = messageBatch.getBatchStats()

  // Check if we can send messages
  const canSend = isConnected &&
                   l2Transaction.isOnL2() &&
                   recipientAddress &&
                   messageContent.trim() &&
                   !messageSigning.isSigning &&
                   ensResolution.isValidRecipient

  if (!isConnected) {
    return (
      <Card>
        <CardContent className="p-6">
          <p>Please connect your wallet to use the messaging system.</p>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="max-w-4xl mx-auto p-4 space-y-4">
      {/* Network Status */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            Network Status
            <Badge variant={l2Transaction.isOnL2() ? "default" : "secondary"}>
              {l2Transaction.getL2Info()?.name || 'L1'}
            </Badge>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex gap-2">
            {l2Transaction.getAvailableL2s().map(network => (
              <Button
                key={network.id}
                variant={network.isCurrent ? "default" : "outline"}
                size="sm"
                onClick={() => l2Transaction.switchToL2(network.id)}
                disabled={!network.hasContract}
              >
                {network.name}
                {!network.hasContract && " (No Contract)"}
              </Button>
            ))}
          </div>
          {!l2Transaction.isOnL2() && (
            <p className="text-sm text-muted-foreground mt-2">
              Switch to an L2 network to send messages
            </p>
          )}
        </CardContent>
      </Card>

      {/* Recipient Input */}
      <Card>
        <CardHeader>
          <CardTitle>Recipient</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            <Input
              placeholder="Enter ENS name (e.g., vitalik.eth) or address"
              value={recipientInput}
              onChange={(e) => setRecipientInput(e.target.value)}
            />
            {ensResolution.isResolving && (
              <p className="text-sm text-muted-foreground flex items-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin" />
                Resolving ENS name...
              </p>
            )}
            {ensResolution.resolvedAddress && (
              <p className="text-sm text-green-600 flex items-center gap-2">
                <CheckCircle className="w-4 h-4" />
                Resolved to: {ensResolution.resolvedAddress}
              </p>
            )}
            {ensResolution.error && (
              <p className="text-sm text-red-600 flex items-center gap-2">
                <AlertCircle className="w-4 h-4" />
                {ensResolution.error}
              </p>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Message Composition */}
      <Card>
        <CardHeader>
          <CardTitle>Send Message</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="flex gap-2">
              <Input
                placeholder="Type your message..."
                value={messageContent}
                onChange={(e) => setMessageContent(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && canSend && handleSendMessage()}
                disabled={!canSend}
                className="flex-1"
              />
              <Button
                onClick={handleSendMessage}
                disabled={!canSend}
                className="flex items-center gap-2"
              >
                {messageSigning.isSigning ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
                Send
              </Button>
            </div>

            {/* Status Messages */}
            <div className="text-sm space-y-1">
              {messageSigning.error && (
                <p className="text-red-600">Signing error: {messageSigning.error}</p>
              )}
              {messageBatch.error && (
                <p className="text-red-600">Batch error: {messageBatch.error}</p>
              )}
              {messageSigning.isSuccess && (
                <p className="text-green-600">Message signed successfully!</p>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Batch Status */}
      {batchStats.queueSize > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Message Batch</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span>Messages queued: {batchStats.queueSize}/50</span>
                <Button
                  onClick={messageBatch.submitBatch}
                  disabled={!batchStats.canSubmit}
                  size="sm"
                >
                  {messageBatch.isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin mr-2" />
                      Submitting...
                    </>
                  ) : (
                    'Submit Batch'
                  )}
                </Button>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2">
                <div
                  className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                  style={{ width: `${(batchStats.queueSize / 50) * 100}%` }}
                />
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Messages Display */}
      <Card>
        <CardHeader>
          <CardTitle>Messages</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4 max-h-96 overflow-y-auto">
            {conversationMessages.length === 0 ? (
              <p className="text-muted-foreground text-center py-8">
                No messages yet. Send a message to get started!
              </p>
            ) : (
              conversationMessages.map((message: ChatMessage) => (
                <div
                  key={message.id}
                  className={`flex ${message.sender === address ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-xs lg:max-w-md px-4 py-2 rounded-lg ${
                      message.sender === address
                        ? 'bg-blue-500 text-white'
                        : 'bg-gray-200 text-gray-900'
                    }`}
                  >
                    <p className="text-sm">{message.content}</p>
                    <div className="flex items-center justify-between mt-1">
                      <span className="text-xs opacity-70">
                        {new Date(Number(message.timestamp) * 1000).toLocaleTimeString()}
                      </span>
                      {message.status === 'pending' && (
                        <Loader2 className="w-3 h-3 opacity-70 animate-spin" />
                      )}
                      {message.status === 'confirmed' && (
                        <CheckCircle className="w-3 h-3 opacity-70" />
                      )}
                      {message.status === 'failed' && (
                        <AlertCircle className="w-3 h-3 opacity-70" />
                      )}
                    </div>
                  </div>
                </div>
              ))
            )}

            {chatMessages.isLoading && (
              <div className="flex justify-center py-4">
                <Loader2 className="w-6 h-6 animate-spin" />
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Gas Estimation */}
      {l2Transaction.isOnL2() && batchStats.queueSize > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Gas Estimation</CardTitle>
          </CardHeader>
          <CardContent>
            <Button
              onClick={() => l2Transaction.estimateBatchGas(batchStats.queueSize)}
              variant="outline"
              size="sm"
            >
              Estimate Gas Cost
            </Button>
            {l2Transaction.estimatedCost && (
              <p className="text-sm mt-2">
                Estimated cost: {l2Transaction.estimatedCost} ETH
              </p>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  )
}

export default MessageExample