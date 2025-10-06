import { SignedMessage } from '@/config/messageContract'

// EIP-712 domain separator for the message contract
export const MESSAGE_DOMAIN = {
  name: 'L2MessageContract',
  version: '1.0',
  chainId: 1, // Will be updated based on current chain
  verifyingContract: '0x0000000000000000000000000000000000000000' as `0x${string}`, // Will be updated with contract address
} as const

// EIP-712 message type definition
export const MESSAGE_TYPES = {
  Message: [
    { name: 'sender', type: 'address' },
    { name: 'recipient', type: 'address' },
    { name: 'content', type: 'string' },
    { name: 'timestamp', type: 'uint256' },
    { name: 'nonce', type: 'uint256' },
  ],
} as const

/**
 * Create EIP-712 typed data for message signing
 * @param message The message data to sign
 * @param chainId Current chain ID
 * @param contractAddress Contract address
 * @returns Typed data object for signing
 */
export function createMessageTypedData(
  message: Omit<SignedMessage, 'signature'>,
  chainId: number,
  contractAddress: `0x${string}`
) {
  return {
    domain: {
      ...MESSAGE_DOMAIN,
      chainId,
      verifyingContract: contractAddress,
    },
    types: MESSAGE_TYPES,
    primaryType: 'Message',
    message: {
      sender: message.sender,
      recipient: message.recipient,
      content: message.content,
      timestamp: message.timestamp,
      nonce: message.nonce,
    },
  }
}

/**
 * Sign a message using EIP-712 structured data
 * @param message The message to sign
 * @param chainId Current chain ID
 * @param contractAddress Contract address
 * @param signTypedData Function to sign typed data (from wagmi hook)
 * @returns Promise resolving to signed message
 */
export async function signMessage(
  message: Omit<SignedMessage, 'signature'>,
  chainId: number,
  contractAddress: `0x${string}`,
  signTypedData: (args: any) => Promise<`0x${string}`>
): Promise<SignedMessage> {
  try {
    const typedData = createMessageTypedData(message, chainId, contractAddress)

    // Sign the typed data using wagmi's signTypedData
    const signature = await signTypedData(typedData)

    return {
      ...message,
      signature,
    }
  } catch (error) {
    console.error('Error signing message:', error)
    throw new Error('Failed to sign message')
  }
}

/**
 * Verify a message signature (basic client-side check)
 * @param signedMessage The signed message to verify
 * @param expectedSigner Expected signer address
 * @returns boolean indicating if signature is valid
 * @note This is a basic check. Full verification should happen on-chain
 */
export function verifyMessageSignature(
  signedMessage: SignedMessage,
  expectedSigner: `0x${string}`
): boolean {
  try {
    // Basic validation: check if sender matches expected signer
    // Full EIP-712 signature verification should be done on-chain
    return signedMessage.sender === expectedSigner && !!signedMessage.signature
  } catch (error) {
    console.error('Error verifying signature:', error)
    return false
  }
}

/**
 * Create a message object with current timestamp and nonce
 * @param sender Sender address
 * @param recipient Recipient address
 * @param content Message content
 * @param nonce Current nonce for the sender
 * @returns Message object ready for signing
 */
export function createMessageData(
  sender: `0x${string}`,
  recipient: `0x${string}`,
  content: string,
  nonce: bigint
): Omit<SignedMessage, 'signature'> {
  return {
    sender,
    recipient,
    content,
    timestamp: BigInt(Math.floor(Date.now() / 1000)), // Current timestamp in seconds
    nonce,
  }
}