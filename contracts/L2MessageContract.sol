// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import "@openzeppelin/contracts/utils/cryptography/EIP712.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title L2MessageContract
 * @dev Gas-efficient messaging contract for Layer 2 networks with off-chain signing
 */
contract L2MessageContract is EIP712, ReentrancyGuard, Ownable {
    using ECDSA for bytes32;

    // EIP-712 type hash for message signing
    bytes32 private constant MESSAGE_TYPEHASH = keccak256(
        "Message(address sender,address recipient,string content,uint256 timestamp,uint256 nonce)"
    );

    // Message structure
    struct Message {
        address sender;
        address recipient;
        string content;
        uint256 timestamp;
        uint256 nonce;
        bytes signature;
    }

    // Stored message structure (without signature)
    struct StoredMessage {
        address sender;
        address recipient;
        string content;
        uint256 timestamp;
        uint256 nonce;
    }

    // Events
    event MessageBatchProcessed(
        address indexed processor,
        uint256 messageCount,
        uint256 batchId
    );

    event MessageSent(
        address indexed sender,
        address indexed recipient,
        uint256 timestamp,
        uint256 nonce
    );

    // State variables
    mapping(address => uint256) public nonces; // User nonces for replay protection
    mapping(address => StoredMessage[]) public userMessages; // Messages per user
    mapping(bytes32 => bool) public processedMessages; // Prevent duplicate processing
    uint256 public batchCounter;

    // ENS Registry interface (simplified)
    address public ensRegistry;

    // Rate limiting
    mapping(address => uint256) public lastMessageTime;
    uint256 public constant RATE_LIMIT = 1 minutes; // Minimum time between messages

    constructor(address _ensRegistry)
        EIP712("L2MessageContract", "1.0")
        Ownable(msg.sender)
    {
        ensRegistry = _ensRegistry;
    }

    /**
     * @dev Submit a batch of signed messages for processing
     * @param messages Array of signed messages to process
     */
    function submitMessageBatch(Message[] calldata messages)
        external
        nonReentrant
    {
        require(messages.length > 0, "Empty batch");
        require(messages.length <= 50, "Batch too large"); // Gas limit protection

        uint256 validMessages = 0;

        for (uint256 i = 0; i < messages.length; i++) {
            Message memory msg = messages[i];

            // Validate message
            if (_validateMessage(msg)) {
                // Store message
                _storeMessage(msg);
                validMessages++;
            }
        }

        require(validMessages > 0, "No valid messages");

        batchCounter++;
        emit MessageBatchProcessed(msg.sender, validMessages, batchCounter);
    }

    /**
     * @dev Validate a signed message
     * @param msg The message to validate
     * @return bool True if message is valid
     */
    function _validateMessage(Message memory msg) internal returns (bool) {
        // Check timestamp (within 1 hour window)
        require(
            msg.timestamp <= block.timestamp + 3600 &&
            msg.timestamp >= block.timestamp - 3600,
            "Invalid timestamp"
        );

        // Check nonce
        require(msg.nonce == nonces[msg.sender], "Invalid nonce");

        // Rate limiting
        require(
            block.timestamp >= lastMessageTime[msg.sender] + RATE_LIMIT,
            "Rate limit exceeded"
        );

        // Verify signature
        bytes32 structHash = keccak256(
            abi.encode(
                MESSAGE_TYPEHASH,
                msg.sender,
                msg.recipient,
                keccak256(bytes(msg.content)),
                msg.timestamp,
                msg.nonce
            )
        );

        bytes32 digest = _hashTypedDataV4(structHash);
        address recoveredSigner = digest.recover(msg.signature);

        require(recoveredSigner == msg.sender, "Invalid signature");

        // Check for duplicate processing
        bytes32 messageHash = keccak256(abi.encode(msg));
        require(!processedMessages[messageHash], "Message already processed");

        // Mark as processed and increment nonce
        processedMessages[messageHash] = true;
        nonces[msg.sender]++;
        lastMessageTime[msg.sender] = block.timestamp;

        return true;
    }

    /**
     * @dev Store a validated message
     * @param msg The message to store
     */
    function _storeMessage(Message memory msg) internal {
        StoredMessage memory storedMsg = StoredMessage({
            sender: msg.sender,
            recipient: msg.recipient,
            content: msg.content,
            timestamp: msg.timestamp,
            nonce: msg.nonce
        });

        userMessages[msg.recipient].push(storedMsg);

        emit MessageSent(msg.sender, msg.recipient, msg.timestamp, msg.nonce);
    }

    /**
     * @dev Get messages for a user
     * @param user The user address
     * @param startIndex Starting index for pagination
     * @param limit Maximum messages to return
     * @return Array of messages
     */
    function getMessages(
        address user,
        uint256 startIndex,
        uint256 limit
    ) external view returns (StoredMessage[] memory) {
        StoredMessage[] storage messages = userMessages[user];
        uint256 totalMessages = messages.length;

        if (startIndex >= totalMessages) {
            return new StoredMessage[](0);
        }

        uint256 endIndex = startIndex + limit;
        if (endIndex > totalMessages) {
            endIndex = totalMessages;
        }

        uint256 resultLength = endIndex - startIndex;
        StoredMessage[] memory result = new StoredMessage[](resultLength);

        for (uint256 i = 0; i < resultLength; i++) {
            result[i] = messages[startIndex + i];
        }

        return result;
    }

    /**
     * @dev Get total message count for a user
     * @param user The user address
     * @return Total number of messages
     */
    function getMessageCount(address user) external view returns (uint256) {
        return userMessages[user].length;
    }

    /**
     * @dev Resolve ENS name to address (simplified implementation)
     * @param ensName The ENS name
     * @return The resolved address
     */
    function resolveENS(string calldata ensName) external view returns (address) {
        // This is a simplified implementation
        // In production, integrate with actual ENS registry
        bytes32 node = keccak256(abi.encodePacked(ensName));
        // Mock resolution - replace with actual ENS lookup
        return address(uint160(uint256(node)));
    }

    /**
     * @dev Update ENS registry address
     * @param _ensRegistry New ENS registry address
     */
    function updateENSRegistry(address _ensRegistry) external onlyOwner {
        ensRegistry = _ensRegistry;
    }

    /**
     * @dev Get current nonce for a user
     * @param user The user address
     * @return Current nonce
     */
    function getNonce(address user) external view returns (uint256) {
        return nonces[user];
    }
}