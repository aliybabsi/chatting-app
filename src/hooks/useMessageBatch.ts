import { useState, useCallback, useEffect } from 'react'
import { useWriteContract, useWaitForTransactionReceipt, useChainId } from 'wagmi'
import { useToast } from '@/hooks/use-toast'
import { SignedMessage, MESSAGE_CONTRACT_ABI, MESSAGE_CONTRACT_ADDRESSES } from '@/config/messageContract'

export interface BatchState {
  queuedMessages: SignedMessage[]
  isSubmitting: boolean
  isSuccess: boolean
  error: string | null
  lastBatchId: bigint | null
  txHash: `0x${string}` | null
}

const MAX_BATCH_SIZE = 50 // Maximum messages per batch (matches contract limit)

export function useMessageBatch() {
  const chainId = useChainId()
  const { toast } = useToast()
  const [state, setState] = useState<BatchState>({
    queuedMessages: [],
    isSubmitting: false,
    isSuccess: false,
    error: null,
    lastBatchId: null,
    txHash: null,
  })

  const {
    writeContract,
    data: hash,
    error: writeError,
    isPending: isWritePending,
  } = useWriteContract()

  const { isLoading: isConfirming, isSuccess: isConfirmed } = useWaitForTransactionReceipt({
    hash,
  })

  // Update state when transaction confirms
  useEffect(() => {
    if (isConfirmed && hash) {
      setState(prev => ({
        ...prev,
        isSubmitting: false,
        isSuccess: true,
        txHash: hash,
        queuedMessages: [], // Clear queue on success
      }))

      toast({
        title: "Batch Submitted",
        description: `Message batch submitted successfully. TX: ${hash.slice(0, 10)}...`,
      })
    }
  }, [isConfirmed, hash, toast])

  // Handle write errors
  useEffect(() => {
    if (writeError) {
      console.error('Batch submission error:', writeError)
      setState(prev => ({
        ...prev,
        isSubmitting: false,
        isSuccess: false,
        error: writeError.message || 'Failed to submit batch',
      }))

      toast({
        title: "Batch Submission Failed",
        description: writeError.message || 'Failed to submit message batch',
        variant: "destructive",
      })
    }
  }, [writeError, toast])

  /**
   * Add a signed message to the queue
   * @param message Signed message to queue
   */
  const queueMessage = useCallback((message: SignedMessage) => {
    setState(prev => {
      // Check if message is already queued
      const isAlreadyQueued = prev.queuedMessages.some(
        m => m.sender === message.sender &&
             m.recipient === message.recipient &&
             m.content === message.content &&
             m.timestamp === message.timestamp
      )

      if (isAlreadyQueued) {
        toast({
          title: "Message Already Queued",
          description: "This message is already in the queue",
          variant: "destructive",
        })
        return prev
      }

      const newQueue = [...prev.queuedMessages, message]

      // Auto-submit if queue reaches max size
      if (newQueue.length >= MAX_BATCH_SIZE) {
        // Note: Auto-submission would be handled by a separate effect
        // For now, just queue and let user manually submit
      }

      return {
        ...prev,
        queuedMessages: newQueue,
      }
    })
  }, [toast])

  /**
   * Remove a message from the queue
   * @param index Index of message to remove
   */
  const removeMessage = useCallback((index: number) => {
    setState(prev => ({
      ...prev,
      queuedMessages: prev.queuedMessages.filter((_, i) => i !== index),
    }))
  }, [])

  /**
   * Clear the entire queue
   */
  const clearQueue = useCallback(() => {
    setState(prev => ({
      ...prev,
      queuedMessages: [],
      isSuccess: false,
      error: null,
    }))
  }, [])

  /**
   * Submit the current batch of messages
   */
  const submitBatch = useCallback(async () => {
    if (state.queuedMessages.length === 0) {
      toast({
        title: "No Messages",
        description: "No messages in queue to submit",
        variant: "destructive",
      })
      return
    }

    const contractAddress = MESSAGE_CONTRACT_ADDRESSES[chainId]
    if (!contractAddress || contractAddress === '0x0000000000000000000000000000000000000000') {
      const error = `Message contract not deployed on chain ${chainId}`
      setState(prev => ({ ...prev, error }))
      toast({
        title: "Contract Error",
        description: error,
        variant: "destructive",
      })
      return
    }

    setState(prev => ({
      ...prev,
      isSubmitting: true,
      error: null,
      isSuccess: false,
    }))

    try {
      // Convert messages to contract format
      const contractMessages = state.queuedMessages.map(msg => ({
        sender: msg.sender,
        recipient: msg.recipient,
        content: msg.content,
        timestamp: msg.timestamp,
        nonce: msg.nonce,
        signature: msg.signature,
      }))

      // Submit batch to contract
      writeContract({
        address: contractAddress,
        abi: MESSAGE_CONTRACT_ABI,
        functionName: 'submitMessageBatch',
        args: [contractMessages],
        chainId,
      })

    } catch (error: any) {
      const errorMessage = error?.message || 'Failed to submit batch'
      console.error('Batch submission error:', error)

      setState(prev => ({
        ...prev,
        isSubmitting: false,
        isSuccess: false,
        error: errorMessage,
      }))

      toast({
        title: "Batch Submission Failed",
        description: errorMessage,
        variant: "destructive",
      })
    }
  }, [state.queuedMessages, chainId, writeContract, toast])

  /**
   * Get batch statistics
   */
  const getBatchStats = useCallback(() => {
    return {
      queueSize: state.queuedMessages.length,
      maxBatchSize: MAX_BATCH_SIZE,
      canSubmit: state.queuedMessages.length > 0 && !state.isSubmitting,
      isFull: state.queuedMessages.length >= MAX_BATCH_SIZE,
    }
  }, [state.queuedMessages.length, state.isSubmitting])

  /**
   * Reset batch state
   */
  const reset = useCallback(() => {
    setState({
      queuedMessages: [],
      isSubmitting: false,
      isSuccess: false,
      error: null,
      lastBatchId: null,
      txHash: null,
    })
  }, [])

  return {
    ...state,
    queueMessage,
    removeMessage,
    clearQueue,
    submitBatch,
    getBatchStats,
    reset,
    isPending: isWritePending || isConfirming,
  }
}