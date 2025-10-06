import { useState, useEffect } from 'react'
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { ArrowLeft, MoreVertical, Send, Smile, Users, Loader2, CheckCircle, AlertCircle, Clock } from "lucide-react"
import { Link, Navigate, useParams } from "react-router-dom"
import { useAccount, useReadContract } from 'wagmi'
import { useContractRead, useUserProfile } from '@/hooks/useContract'
import { useMessageSigning } from '@/hooks/useMessageSigning'
import { useMessageBatch } from '@/hooks/useMessageBatch'
import { useChatMessages } from '@/hooks/useChatMessages'
import { useL2Transaction } from '@/hooks/useL2Transaction'
import { useENSResolution } from '@/hooks/useENSResolution'
import { MESSAGE_CONTRACT_ADDRESSES, MESSAGE_CONTRACT_ABI } from '@/config/messageContract'

// Define the User type
type User = {
  wallet: string
  name: string
  ipfsHash: string
  registeredAt: string
}

const ChatWindow = () => {
  const { wallet } = useParams<{ wallet: string }>()
  const { address, isConnected } = useAccount()
  const { isRegistered } = useUserProfile()
  const { allUsers } = useContractRead()
  const [users, setUsers] = useState<User[]>([])

  // Message state
  const [newMessage, setNewMessage] = useState("")
  const [recipientAddress, setRecipientAddress] = useState<`0x${string}` | null>(null)
  const [recipientInput, setRecipientInput] = useState("")

  // Initialize hooks (MUST be called before any early returns)
  const messageSigning = useMessageSigning()
  const messageBatch = useMessageBatch()
  const l2Transaction = useL2Transaction()
  const ensResolution = useENSResolution()
  const chatMessages = useChatMessages(recipientAddress || undefined)

  // Get user nonce for signing
  const { data: userNonce } = useReadContract({
    address: MESSAGE_CONTRACT_ADDRESSES[l2Transaction.currentChainId],
    abi: MESSAGE_CONTRACT_ABI,
    functionName: 'getNonce',
    args: address ? [address] : undefined,
    query: {
      enabled: !!address && l2Transaction.isOnL2(),
    },
  })

  // Load users and set recipient address
  useEffect(() => {
    if (allUsers) {
      const [wallets, names, ipfsHashes, timestamps] = allUsers
      const processedUsers: User[] = wallets.map((wallet, index) => ({
        wallet,
        name: names[index],
        ipfsHash: ipfsHashes[index],
        registeredAt: timestamps[index].toString(),
      }))
      setUsers(processedUsers)

      // Set recipient address when wallet param matches
      if (wallet) {
        // First check if it's a direct address match
        const chatUser = processedUsers.find(
          (u) => u.wallet.toLowerCase() === wallet?.toLowerCase()
        )
        if (chatUser) {
          setRecipientAddress(chatUser.wallet as `0x${string}`)
        } else {
          // Try to resolve as ENS name
          ensResolution.validateAndResolveRecipient(wallet).then((result) => {
            if (result.isValid && result.address) {
              setRecipientAddress(result.address)
            }
          })
        }
      }
    }
  }, [allUsers, wallet])

  // Handle message sending with signing
  const handleSend = async () => {
    if (!newMessage.trim() || !address || !recipientAddress) return

    try {
      // Use nonce from contract if available, otherwise use a simple counter
      // For gas-free messaging, we can use a local nonce that's not tied to on-chain state
      let nonceToUse = userNonce || BigInt(Date.now()) // Fallback to timestamp-based nonce

      // Sign the message
      const signedMessage = await messageSigning.signMessageAsync(
        recipientAddress,
        newMessage.trim(),
        nonceToUse
      )

      if (signedMessage) {
        // Add to pending messages for optimistic UI
        chatMessages.addPendingMessage(signedMessage)

        // Only queue for batch submission if we're on a network with the contract deployed
        if (l2Transaction.isOnL2()) {
          messageBatch.queueMessage(signedMessage)
        }

        // Clear input
        setNewMessage("")
      }
    } catch (error) {
      console.error('Send error:', error)
    }
  }

  // Get chat user
  const chatUser = users.find(
    (u) => u.wallet.toLowerCase() === wallet?.toLowerCase()
  )

  // Get conversation messages
  const conversationMessages = chatMessages.getConversationMessages(recipientAddress || '0x0')
  const batchStats = messageBatch.getBatchStats()

  // Early returns (AFTER all hooks are called)
  if (!isConnected) return <Navigate to="/connect" replace />
  if (!isRegistered) return <Navigate to="/register" replace />

  if (!chatUser) {
    return (
      <div className="flex items-center justify-center h-screen">
        <p className="text-muted-foreground">User not found</p>
      </div>
    )
  }


  return (
    <div className="flex flex-col h-screen bg-gradient-subtle">
      <header className="flex items-center justify-between px-4 py-3 border-b bg-card/80 backdrop-blur-sm">
        <div className="flex items-center space-x-3">
          <Link to="/chat">
            <Button variant="ghost" size="icon">
              <ArrowLeft className="w-5 h-5" />
            </Button>
          </Link>
          <Avatar className="w-10 h-10">
            <AvatarImage
              src={chatUser.ipfsHash ? `https://ipfs.io/ipfs/${chatUser.ipfsHash}` : undefined}
              alt={chatUser.name}
            />
            <AvatarFallback>{chatUser.name.slice(0, 2).toUpperCase()}</AvatarFallback>
          </Avatar>
          <div>
            <h3 className="font-semibold">
              {chatUser.name}
              {ensResolution.isResolving && <Loader2 className="w-4 h-4 inline ml-2 animate-spin" />}
            </h3>
            <p className="text-xs text-muted-foreground">
              {ensResolution.isENSName(wallet || '') ? (
                <>
                  {wallet} → {chatUser.wallet.slice(0, 6)}...{chatUser.wallet.slice(-4)}
                </>
              ) : (
                <>
                  {chatUser.wallet.slice(0, 6)}...{chatUser.wallet.slice(-4)}
                </>
              )}
            </p>
            {ensResolution.error && (
              <p className="text-xs text-destructive">{ensResolution.error}</p>
            )}
          </div>
        </div>
        <div className="flex items-center space-x-2">
          {/* L2 Network Indicator */}
          <Badge variant={l2Transaction.isOnL2() ? "default" : "secondary"}>
            {l2Transaction.getL2Info()?.name || 'L1'}
          </Badge>
          <Button variant="ghost" size="icon">
            <MoreVertical className="w-5 h-5" />
          </Button>
        </div>
      </header>

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {conversationMessages.map((message) => (
          <div
            key={message.id}
            className={`flex ${message.sender === address ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`max-w-xs lg:max-w-md px-4 py-2 rounded-lg ${
                message.sender === address
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-muted'
              }`}
            >
              <p className="text-sm">{message.content}</p>
              <div className="flex items-center justify-between mt-1">
                <span className="text-xs opacity-70">
                  {new Date(Number(message.timestamp) * 1000).toLocaleTimeString()}
                </span>
                {message.status === 'pending' && (
                  <Clock className="w-3 h-3 opacity-70" />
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
        ))}

        {chatMessages.isLoading && (
          <div className="flex justify-center">
            <Loader2 className="w-4 h-4 animate-spin" />
          </div>
        )}
      </div>

      {/* Batch Status Bar */}
      {batchStats.queueSize > 0 && (
        <div className="px-4 py-2 bg-muted/50 border-t">
          <div className="flex items-center justify-between text-sm">
            <span>Batch Queue: {batchStats.queueSize}/50</span>
            <div className="flex items-center space-x-2">
              {messageBatch.isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Submitting...</span>
                </>
              ) : (
                <Button
                  size="sm"
                  onClick={messageBatch.submitBatch}
                  disabled={!batchStats.canSubmit}
                >
                  Submit Batch
                </Button>
              )}
            </div>
          </div>
          <Progress
            value={(batchStats.queueSize / 50) * 100}
            className="mt-1"
          />
        </div>
      )}

      {/* Message Input */}
      <footer className="px-4 py-3 border-t bg-card/80 backdrop-blur-sm">
        <div className="flex items-center space-x-2">
          <Button variant="ghost" size="icon">
            <Smile className="w-5 h-5" />
          </Button>
          <Input
            placeholder="Type a message..."
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && !messageSigning.isSigning && handleSend()}
            disabled={messageSigning.isSigning}
          />
          <Button
            variant="web3"
            size="icon"
            onClick={handleSend}
            disabled={
              messageSigning.isSigning ||
              !newMessage.trim() ||
              ensResolution.isResolving ||
              !ensResolution.isValidRecipient
            }
          >
            {messageSigning.isSigning ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-4 h-4" />
            )}
          </Button>
        </div>

        {/* Status Messages */}
        {ensResolution.isResolving && (
          <p className="text-xs text-muted-foreground mt-1">
            Resolving ENS name...
          </p>
        )}
        {ensResolution.error && (
          <p className="text-xs text-destructive mt-1">{ensResolution.error}</p>
        )}
        {messageSigning.error && (
          <p className="text-xs text-destructive mt-1">{messageSigning.error}</p>
        )}
        {messageBatch.error && (
          <p className="text-xs text-destructive mt-1">{messageBatch.error}</p>
        )}
        {!ensResolution.isValidRecipient && !ensResolution.isResolving && recipientInput.trim() && (
          <p className="text-xs text-muted-foreground mt-1">
            Validating recipient...
          </p>
        )}
        {l2Transaction.isOnL2() && (
          <p className="text-xs text-green-600 mt-1">
            💡 Using {l2Transaction.getL2Info()?.name} for lower fees
          </p>
        )}
      </footer>
    </div>
  )
}
    
export default ChatWindow
