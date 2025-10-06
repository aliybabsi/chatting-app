import { useState, useEffect, useCallback, useRef } from 'react'
import { useAccount, useChainId, useReadContract } from 'wagmi'
import { useToast } from '@/hooks/use-toast'
import { StoredMessage, MESSAGE_CONTRACT_ADDRESSES, MESSAGE_CONTRACT_ABI } from '@/config/messageContract'

export interface ChatMessage extends StoredMessage {
  id: string
  status: 'confirmed' | 'pending' | 'failed'
  localTimestamp: number
}

export interface ChatMessagesState {
  messages: ChatMessage[]
  isLoading: boolean
  error: string | null
  hasMore: boolean
  totalCount: number
  lastFetchTime: number
}

const MESSAGES_PER_PAGE = 20
const POLLING_INTERVAL = 30000 // 30 seconds

export function useChatMessages(recipientAddress?: `0x${string}`) {
  const { address } = useAccount()
  const chainId = useChainId()
  const { toast } = useToast()
  const pollingRef = useRef<NodeJS.Timeout>()

  const [state, setState] = useState<ChatMessagesState>({
    messages: [],
    isLoading: false,
    error: null,
    hasMore: true,
    totalCount: 0,
    lastFetchTime: 0,
  })

  const [currentPage, setCurrentPage] = useState(0)

  // Get contract address
  const contractAddress = MESSAGE_CONTRACT_ADDRESSES[chainId]

  // Read message count
  const { data: messageCount, refetch: refetchCount } = useReadContract({
    address: contractAddress,
    abi: MESSAGE_CONTRACT_ABI,
    functionName: 'getMessageCount',
    args: recipientAddress ? [recipientAddress] : [address || '0x0000000000000000000000000000000000000000'],
    query: {
      enabled: !!address || !!recipientAddress,
    },
  })

  // Read messages
  const { data: contractMessages, refetch: refetchMessages } = useReadContract({
    address: contractAddress,
    abi: MESSAGE_CONTRACT_ABI,
    functionName: 'getMessages',
    args: recipientAddress
      ? [recipientAddress, BigInt(currentPage * MESSAGES_PER_PAGE), BigInt(MESSAGES_PER_PAGE)]
      : [address || '0x0000000000000000000000000000000000000000', BigInt(currentPage * MESSAGES_PER_PAGE), BigInt(MESSAGES_PER_PAGE)],
    query: {
      enabled: !!address || !!recipientAddress,
    },
  })

  // Update messages when contract data changes
  useEffect(() => {
    if (contractMessages && Array.isArray(contractMessages)) {
      const newMessages: ChatMessage[] = contractMessages.map((msg: StoredMessage, index: number) => ({
        ...msg,
        id: `${msg.sender}-${msg.recipient}-${msg.timestamp}-${msg.nonce}`,
        status: 'confirmed' as const,
        localTimestamp: Date.now(),
      }))

      setState(prev => {
        // Merge with existing messages, avoiding duplicates
        const existingIds = new Set(prev.messages.map(m => m.id))
        const uniqueNewMessages = newMessages.filter(m => !existingIds.has(m.id))

        // Sort messages by timestamp (newest first)
        const allMessages = [...prev.messages, ...uniqueNewMessages]
          .sort((a, b) => Number(b.timestamp - a.timestamp))

        return {
          ...prev,
          messages: allMessages,
          isLoading: false,
          error: null,
          lastFetchTime: Date.now(),
        }
      })
    }
  }, [contractMessages])

  // Update total count
  useEffect(() => {
    if (messageCount !== undefined) {
      setState(prev => ({
        ...prev,
        totalCount: Number(messageCount),
        hasMore: (currentPage + 1) * MESSAGES_PER_PAGE < Number(messageCount),
      }))
    }
  }, [messageCount, currentPage])

  // Polling for new messages
  useEffect(() => {
    if (!address && !recipientAddress) return

    const pollMessages = async () => {
      try {
        await refetchCount()
        await refetchMessages()
      } catch (error) {
        console.error('Polling error:', error)
      }
    }

    // Initial fetch
    pollMessages()

    // Set up polling
    pollingRef.current = setInterval(pollMessages, POLLING_INTERVAL)

    return () => {
      if (pollingRef.current) {
        clearInterval(pollingRef.current)
      }
    }
  }, [address, recipientAddress, refetchCount, refetchMessages])

  /**
   * Load more messages (pagination)
   */
  const loadMore = useCallback(async () => {
    if (!state.hasMore || state.isLoading) return

    setState(prev => ({ ...prev, isLoading: true }))
    setCurrentPage(prev => prev + 1)
  }, [state.hasMore, state.isLoading])

  /**
   * Refresh messages
   */
  const refresh = useCallback(async () => {
    setState(prev => ({ ...prev, isLoading: true }))
    setCurrentPage(0)

    try {
      await refetchCount()
      await refetchMessages()
    } catch (error: any) {
      const errorMessage = error?.message || 'Failed to refresh messages'
      setState(prev => ({
        ...prev,
        isLoading: false,
        error: errorMessage,
      }))

      toast({
        title: "Refresh Failed",
        description: errorMessage,
        variant: "destructive",
      })
    }
  }, [refetchCount, refetchMessages, toast])

  /**
   * Add a pending message (for optimistic updates)
   */
  const addPendingMessage = useCallback((message: Omit<ChatMessage, 'id' | 'status' | 'localTimestamp'>) => {
    const pendingMessage: ChatMessage = {
      ...message,
      id: `pending-${Date.now()}-${Math.random()}`,
      status: 'pending',
      localTimestamp: Date.now(),
    }

    setState(prev => ({
      ...prev,
      messages: [pendingMessage, ...prev.messages],
    }))

    return pendingMessage.id
  }, [])

  /**
   * Update message status
   */
  const updateMessageStatus = useCallback((messageId: string, status: ChatMessage['status']) => {
    setState(prev => ({
      ...prev,
      messages: prev.messages.map(msg =>
        msg.id === messageId ? { ...msg, status } : msg
      ),
    }))
  }, [])

  /**
   * Remove a message
   */
  const removeMessage = useCallback((messageId: string) => {
    setState(prev => ({
      ...prev,
      messages: prev.messages.filter(msg => msg.id !== messageId),
    }))
  }, [])

  /**
   * Get messages for a specific conversation
   */
  const getConversationMessages = useCallback((otherAddress: `0x${string}`) => {
    return state.messages.filter(msg =>
      (msg.sender === address && msg.recipient === otherAddress) ||
      (msg.sender === otherAddress && msg.recipient === address)
    )
  }, [state.messages, address])

  /**
   * Get unread message count
   */
  const getUnreadCount = useCallback(() => {
    // This would need to be implemented with a read status tracking system
    // For now, return 0
    return 0
  }, [])

  /**
   * Clear all messages
   */
  const clearMessages = useCallback(() => {
    setState(prev => ({
      ...prev,
      messages: [],
      currentPage: 0,
      hasMore: true,
    }))
  }, [])

  return {
    ...state,
    loadMore,
    refresh,
    addPendingMessage,
    updateMessageStatus,
    removeMessage,
    getConversationMessages,
    getUnreadCount,
    clearMessages,
  }
}