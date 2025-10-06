import { useState } from 'react'
import { useAccount, useChainId, useSignTypedData } from 'wagmi'
import { useToast } from '@/hooks/use-toast'
import { SignedMessage } from '@/config/messageContract'
import { createMessageTypedData, signMessage, createMessageData, verifyMessageSignature } from '@/lib/eip712'
import { MESSAGE_CONTRACT_ADDRESSES } from '@/config/messageContract'

export interface MessageSigningState {
  isSigning: boolean
  isSuccess: boolean
  error: string | null
  signedMessage: SignedMessage | null
}

export function useMessageSigning() {
  const { address } = useAccount()
  const chainId = useChainId()
  const { toast } = useToast()
  const [state, setState] = useState<MessageSigningState>({
    isSigning: false,
    isSuccess: false,
    error: null,
    signedMessage: null,
  })

  const { signTypedDataAsync } = useSignTypedData()

  /**
   * Sign a message with EIP-712
   * @param recipient Recipient address
   * @param content Message content
   * @param nonce Current nonce for the sender (can be from contract or local)
   * @returns Promise resolving to signed message
   */
  const signMessageAsync = async (
    recipient: `0x${string}`,
    content: string,
    nonce: bigint
  ): Promise<SignedMessage | null> => {
    if (!address) {
      const error = 'No wallet connected'
      setState(prev => ({ ...prev, error, isSuccess: false }))
      toast({
        title: "Signing Error",
        description: error,
        variant: "destructive",
      })
      return null
    }

    if (!content.trim()) {
      const error = 'Message content cannot be empty'
      setState(prev => ({ ...prev, error, isSuccess: false }))
      toast({
        title: "Signing Error",
        description: error,
        variant: "destructive",
      })
      return null
    }

    setState(prev => ({
      ...prev,
      isSigning: true,
      error: null,
      isSuccess: false,
      signedMessage: null
    }))

    try {
      // Get contract address for current chain
      const contractAddress = MESSAGE_CONTRACT_ADDRESSES[chainId]
      if (!contractAddress || contractAddress === '0x0000000000000000000000000000000000000000') {
        throw new Error(`Message contract not deployed on chain ${chainId}`)
      }

      // Create message data
      const messageData = createMessageData(address, recipient, content, nonce)

      // Create typed data
      const typedData = createMessageTypedData(messageData, chainId, contractAddress)

      // Sign the message
      const signature = await signTypedDataAsync({
        ...typedData,
        account: address,
      })

      const signedMessage: SignedMessage = {
        ...messageData,
        signature,
      }

      // Verify signature (basic check)
      const isValid = verifyMessageSignature(signedMessage, address)
      if (!isValid) {
        throw new Error('Signature verification failed')
      }

      setState(prev => ({
        ...prev,
        isSigning: false,
        isSuccess: true,
        signedMessage,
        error: null,
      }))

      toast({
        title: "Message Signed",
        description: "Your message has been signed successfully",
      })

      return signedMessage
    } catch (error: any) {
      const errorMessage = error?.message || 'Failed to sign message'
      console.error('Message signing error:', error)

      setState(prev => ({
        ...prev,
        isSigning: false,
        isSuccess: false,
        error: errorMessage,
        signedMessage: null,
      }))

      toast({
        title: "Signing Failed",
        description: errorMessage,
        variant: "destructive",
      })

      return null
    }
  }

  /**
   * Reset the signing state
   */
  const reset = () => {
    setState({
      isSigning: false,
      isSuccess: false,
      error: null,
      signedMessage: null,
    })
  }

  return {
    ...state,
    signMessageAsync,
    reset,
  }
}