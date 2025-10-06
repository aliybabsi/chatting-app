import { useState, useCallback } from 'react'
import { useReadContract, useChainId } from 'wagmi'
import { useToast } from '@/hooks/use-toast'
import { MESSAGE_CONTRACT_ADDRESSES, MESSAGE_CONTRACT_ABI } from '@/config/messageContract'
import { isAddress } from 'viem'

export interface ENSResolutionState {
  isResolving: boolean
  resolvedAddress: `0x${string}` | null
  error: string | null
  isValidRecipient: boolean
}

export function useENSResolution() {
  const chainId = useChainId()
  const { toast } = useToast()
  const [state, setState] = useState<ENSResolutionState>({
    isResolving: false,
    resolvedAddress: null,
    error: null,
    isValidRecipient: false,
  })

  // ENS resolution from message contract
  const { data: resolvedAddr, refetch: refetchENS } = useReadContract({
    address: MESSAGE_CONTRACT_ADDRESSES[chainId],
    abi: MESSAGE_CONTRACT_ABI,
    functionName: 'resolveENS',
    query: {
      enabled: false, // Only call when needed
    },
  })

  /**
   * Validate and resolve recipient (ENS name or address)
   * @param recipient ENS name or Ethereum address
   * @returns Promise resolving to validation result
   */
  const validateAndResolveRecipient = useCallback(async (
    recipient: string
  ): Promise<{ address: `0x${string}` | null; isValid: boolean }> => {
    if (!recipient.trim()) {
      setState({
        isResolving: false,
        resolvedAddress: null,
        error: 'Recipient is required',
        isValidRecipient: false,
      })
      return { address: null, isValid: false }
    }

    setState(prev => ({
      ...prev,
      isResolving: true,
      error: null,
    }))

    try {
      let resolvedAddress: `0x${string}` | null = null

      // Check if it's already an address
      if (isAddress(recipient)) {
        resolvedAddress = recipient as `0x${string}`
      } else {
        // Try to resolve as ENS name
        const ensResult = await refetchENS({
          args: [recipient],
        })

        if (ensResult.data && isAddress(ensResult.data as string)) {
          resolvedAddress = ensResult.data as `0x${string}`
        } else {
          throw new Error('Invalid ENS name or address')
        }
      }

      // Validate that the resolved address is a valid recipient
      // (You could add additional validation here, like checking if user is registered)

      setState({
        isResolving: false,
        resolvedAddress,
        error: null,
        isValidRecipient: true,
      })

      return { address: resolvedAddress, isValid: true }
    } catch (error: any) {
      const errorMessage = error?.message || 'Failed to resolve recipient'
      console.error('ENS resolution error:', error)

      setState({
        isResolving: false,
        resolvedAddress: null,
        error: errorMessage,
        isValidRecipient: false,
      })

      toast({
        title: "Recipient Validation Failed",
        description: errorMessage,
        variant: "destructive",
      })

      return { address: null, isValid: false }
    }
  }, [refetchENS, toast])

  /**
   * Check if a string is a valid Ethereum address
   * @param address String to check
   * @returns boolean indicating if valid address
   */
  const isValidAddress = useCallback((address: string): boolean => {
    return isAddress(address)
  }, [])

  /**
   * Check if a string looks like an ENS name
   * @param name String to check
   * @returns boolean indicating if it looks like ENS
   */
  const isENSName = useCallback((name: string): boolean => {
    // Basic ENS name validation (contains .eth and is not an address)
    return name.includes('.eth') && !isAddress(name)
  }, [])

  /**
   * Reset the resolution state
   */
  const reset = useCallback(() => {
    setState({
      isResolving: false,
      resolvedAddress: null,
      error: null,
      isValidRecipient: false,
    })
  }, [])

  return {
    ...state,
    validateAndResolveRecipient,
    isValidAddress,
    isENSName,
    reset,
  }
}