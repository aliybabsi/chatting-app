import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt } from 'wagmi'
import { CONTRACT_ADDRESS, CONTRACT_ABI, UserProfile } from '@/config/web3'
import { useToast } from '@/hooks/use-toast'
import { useCallback, useEffect } from 'react'

export function useContractRead() {
  // Get app suffix
  const { data: appSuffix } = useReadContract({
    address: CONTRACT_ADDRESS,
    abi: CONTRACT_ABI,
    functionName: 'appSuffix',
  })

  // Get username length constraints
  const { data: minLength } = useReadContract({
    address: CONTRACT_ADDRESS,
    abi: CONTRACT_ABI,
    functionName: 'MIN_USERNAME_LENGTH',
  })

  const { data: maxLength } = useReadContract({
    address: CONTRACT_ADDRESS,
    abi: CONTRACT_ABI,
    functionName: 'MAX_USERNAME_LENGTH',
  })

  // Get all users
  const { data: allUsers, refetch: refetchAllUsers } = useReadContract({
    address: CONTRACT_ADDRESS,
    abi: CONTRACT_ABI,
    functionName: 'getAllUsers',
  })

  return {
    appSuffix: appSuffix as string,
    minLength: minLength as number,
    maxLength: maxLength as number,
    allUsers: allUsers as [string[], string[], string[], bigint[]] | undefined,
    refetchAllUsers,
  }
}

// Separate hooks for conditional reads
export function useNameAvailability(username: string) {
  return useReadContract({
    address: CONTRACT_ADDRESS,
    abi: CONTRACT_ABI,
    functionName: 'isNameAvailable',
    args: [username],
    query: {
      enabled: !!username && username.length > 0,
    },
  })
}

export function useSuggestedName(username: string) {
  return useReadContract({
    address: CONTRACT_ADDRESS,
    abi: CONTRACT_ABI,
    functionName: 'suggestName',
    args: [username],
    query: {
      enabled: !!username && username.length > 0,
    },
  })
}

export function useUserByAddress(address: string) {
  return useReadContract({
    address: CONTRACT_ADDRESS,
    abi: CONTRACT_ABI,
    functionName: 'getUserByAddress',
    args: [address as `0x${string}`],
    query: {
      enabled: !!address,
    },
  })
}

export function useUserByName(name: string) {
  return useReadContract({
    address: CONTRACT_ADDRESS,
    abi: CONTRACT_ABI,
    functionName: 'getUserByName',
    args: [name],
    query: {
      enabled: !!name,
    },
  })
}

export function useContractActions() {
  const { toast } = useToast()
  const { 
    writeContract, 
    data: hash, 
    error: writeError,
    isPending: isWritePending,
  } = useWriteContract()
  
  const { isLoading: isConfirming, isSuccess: isConfirmed } = useWaitForTransactionReceipt({
    hash,
  })

  // Handle write errors
  useEffect(() => {
    if (writeError) {
      console.error('Write contract error:', writeError)
      toast({
        title: "Registration Error",
        description: writeError.message || "Failed to register user.",
        variant: "destructive",
      })
    }
  }, [writeError, toast])

  // Register user - actual contract call
  const register = useCallback((username: string, ipfsHash: string) => {
    console.log('Starting registration:', { username, ipfsHash })
    
    // @ts-ignore - wagmi v2 typing issue with writeContract
    writeContract({
      address: CONTRACT_ADDRESS,
      abi: CONTRACT_ABI,
      functionName: 'register',
      args: [username, ipfsHash],
    })
    
    return Promise.resolve(true)
  }, [writeContract])

  return {
    register,
    isPending: isWritePending || isConfirming,
    isConfirmed,
    hash,
    error: writeError,
  }
}

export function useUserProfile() {
  const { address } = useAccount()
  const { data: userProfile, refetch } = useUserByAddress(address || '')
  
  console.log('User profile state:', { 
    address, 
    userProfile, 
    isRegistered: !!userProfile && userProfile.name !== ''
  })
  
  return {
    userProfile: userProfile as UserProfile | undefined,
    refetchProfile: refetch,
    isRegistered: !!userProfile && userProfile.name !== '',
  }
}