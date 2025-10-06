import { useState, useCallback, useEffect } from 'react'
import { useAccount, useChainId, useSwitchChain, useEstimateGas, useGasPrice } from 'wagmi'
import { useToast } from '@/hooks/use-toast'
import { polygon, arbitrum, optimism } from 'wagmi/chains'
import { MESSAGE_CONTRACT_ADDRESSES, MESSAGE_CONTRACT_ABI } from '@/config/messageContract'

export interface L2TransactionState {
  currentChainId: number
  isSwitchingChain: boolean
  switchError: string | null
  gasEstimate: bigint | null
  gasPrice: bigint | null
  isEstimatingGas: boolean
  estimatedCost: string | null
}

export const SUPPORTED_L2_CHAINS = [polygon, arbitrum, optimism]

export function useL2Transaction() {
  const { address } = useAccount()
  const currentChainId = useChainId()
  const { toast } = useToast()
  const [state, setState] = useState<L2TransactionState>({
    currentChainId,
    isSwitchingChain: false,
    switchError: null,
    gasEstimate: null,
    gasPrice: null,
    isEstimatingGas: false,
    estimatedCost: null,
  })

  const { switchChain, isPending: isSwitchPending, error: switchChainError } = useSwitchChain()

  // Update current chain when it changes
  useEffect(() => {
    setState(prev => ({ ...prev, currentChainId }))
  }, [currentChainId])

  // Handle chain switch errors
  useEffect(() => {
    if (switchChainError) {
      setState(prev => ({
        ...prev,
        isSwitchingChain: false,
        switchError: switchChainError.message,
      }))

      toast({
        title: "Chain Switch Failed",
        description: switchChainError.message,
        variant: "destructive",
      })
    }
  }, [switchChainError, toast])

  // Update switching state
  useEffect(() => {
    setState(prev => ({
      ...prev,
      isSwitchingChain: isSwitchPending,
      switchError: isSwitchPending ? null : prev.switchError,
    }))
  }, [isSwitchPending])

  /**
   * Switch to a specific L2 network
   * @param chainId Target chain ID
   */
  const switchToL2 = useCallback(async (chainId: number) => {
    const targetChain = SUPPORTED_L2_CHAINS.find(chain => chain.id === chainId)
    if (!targetChain) {
      const error = `Unsupported chain ID: ${chainId}`
      setState(prev => ({ ...prev, switchError: error }))
      toast({
        title: "Unsupported Chain",
        description: error,
        variant: "destructive",
      })
      return false
    }

    if (currentChainId === chainId) {
      return true // Already on the target chain
    }

    try {
      setState(prev => ({
        ...prev,
        isSwitchingChain: true,
        switchError: null,
      }))

      await switchChain({ chainId })

      toast({
        title: "Chain Switched",
        description: `Successfully switched to ${targetChain.name}`,
      })

      return true
    } catch (error: any) {
      const errorMessage = error?.message || 'Failed to switch chain'
      setState(prev => ({
        ...prev,
        isSwitchingChain: false,
        switchError: errorMessage,
      }))

      toast({
        title: "Chain Switch Failed",
        description: errorMessage,
        variant: "destructive",
      })

      return false
    }
  }, [currentChainId, switchChain, toast])

  /**
   * Get available L2 networks
   */
  const getAvailableL2s = useCallback(() => {
    return SUPPORTED_L2_CHAINS.map(chain => ({
      id: chain.id,
      name: chain.name,
      isCurrent: chain.id === currentChainId,
      hasContract: !!MESSAGE_CONTRACT_ADDRESSES[chain.id] &&
                   MESSAGE_CONTRACT_ADDRESSES[chain.id] !== '0x0000000000000000000000000000000000000000',
    }))
  }, [currentChainId])

  /**
   * Estimate gas for message batch submission
   * @param messageCount Number of messages in batch
   */
  const estimateBatchGas = useCallback(async (messageCount: number) => {
    if (!address) return

    const contractAddress = MESSAGE_CONTRACT_ADDRESSES[currentChainId]
    if (!contractAddress || contractAddress === '0x0000000000000000000000000000000000000000') {
      return
    }

    setState(prev => ({ ...prev, isEstimatingGas: true }))

    try {
      // Create mock message data for estimation
      const mockMessages = Array(messageCount).fill(null).map((_, i) => ({
        sender: address,
        recipient: '0x0000000000000000000000000000000000000000' as `0x${string}`,
        content: `Mock message ${i}`,
        timestamp: BigInt(Math.floor(Date.now() / 1000)),
        nonce: BigInt(i),
        signature: '0x0000000000000000000000000000000000000000000000000000000000000000' as `0x${string}`,
      }))

      // Note: In a real implementation, you'd use wagmi's useEstimateGas
      // For now, we'll use approximate values based on L2 gas costs

      let baseGas: bigint
      switch (currentChainId) {
        case polygon.id:
          baseGas = BigInt(50000 + (messageCount * 20000)) // Polygon gas estimate
          break
        case arbitrum.id:
          baseGas = BigInt(30000 + (messageCount * 15000)) // Arbitrum gas estimate
          break
        case optimism.id:
          baseGas = BigInt(40000 + (messageCount * 18000)) // Optimism gas estimate
          break
        default:
          baseGas = BigInt(50000 + (messageCount * 20000))
      }

      // Estimate gas price (simplified)
      const gasPrice = BigInt(20000000000) // 20 gwei

      const totalCost = baseGas * gasPrice
      const costInEth = Number(totalCost) / 1e18

      setState(prev => ({
        ...prev,
        gasEstimate: baseGas,
        gasPrice,
        estimatedCost: costInEth.toFixed(6),
        isEstimatingGas: false,
      }))

    } catch (error) {
      console.error('Gas estimation error:', error)
      setState(prev => ({
        ...prev,
        isEstimatingGas: false,
        gasEstimate: null,
        estimatedCost: null,
      }))
    }
  }, [address, currentChainId])

  /**
   * Get L2-specific information
   */
  const getL2Info = useCallback(() => {
    const chain = SUPPORTED_L2_CHAINS.find(c => c.id === currentChainId)
    if (!chain) return null

    return {
      name: chain.name,
      blockTime: getBlockTime(currentChainId),
      finalityTime: getFinalityTime(currentChainId),
      hasContract: !!MESSAGE_CONTRACT_ADDRESSES[currentChainId] &&
                   MESSAGE_CONTRACT_ADDRESSES[currentChainId] !== '0x0000000000000000000000000000000000000000',
    }
  }, [currentChainId])

  /**
   * Get block time for L2 network
   */
  function getBlockTime(chainId: number): number {
    switch (chainId) {
      case polygon.id: return 2 // ~2 seconds
      case arbitrum.id: return 1 // ~1 second (with Nitro)
      case optimism.id: return 2 // ~2 seconds
      default: return 12 // Ethereum mainnet
    }
  }

  /**
   * Get finality time for L2 network
   */
  function getFinalityTime(chainId: number): number {
    switch (chainId) {
      case polygon.id: return 128 // ~4 minutes (128 blocks * 2s)
      case arbitrum.id: return 1 // Near instant finality
      case optimism.id: return 1 // Near instant finality
      default: return 720 // Ethereum mainnet (~2 minutes)
    }
  }

  /**
   * Check if current network is an L2
   */
  const isOnL2 = useCallback(() => {
    return SUPPORTED_L2_CHAINS.some(chain => chain.id === currentChainId)
  }, [currentChainId])

  return {
    ...state,
    switchToL2,
    getAvailableL2s,
    estimateBatchGas,
    getL2Info,
    isOnL2,
  }
}