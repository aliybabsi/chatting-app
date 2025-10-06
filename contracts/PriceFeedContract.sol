// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

/**
 * @title AggregatorV3Interface
 * @dev Simplified Chainlink interface for price feeds
 */
interface AggregatorV3Interface {
    function latestRoundData() external view returns (
        uint80 roundId,
        int256 answer,
        uint256 startedAt,
        uint256 updatedAt,
        uint80 answeredInRound
    );
}

/**
 * @title PriceFeedContract
 * @dev Contract to fetch and cache crypto prices from Chainlink oracles
 */
contract PriceFeedContract {
    struct PriceData {
        int256 price;
        uint256 timestamp;
        uint80 roundId;
    }

    struct PricePair {
        address feedAddress;
        string description;
        uint256 heartbeat; // Maximum age of price data in seconds
        bool isActive;
    }

    // Price pair mappings
    mapping(bytes32 => PricePair) public pricePairs;
    mapping(bytes32 => PriceData) public latestPrices;

    // Events
    event PriceUpdated(bytes32 indexed pairId, int256 price, uint256 timestamp);
    event PricePairAdded(bytes32 indexed pairId, address feedAddress, string description);
    event PricePairRemoved(bytes32 indexed pairId);

    // Supported price pairs
    bytes32 public constant BTC_USD = keccak256("BTC/USD");
    bytes32 public constant ETH_USD = keccak256("ETH/USD");
    bytes32 public constant BTC_ETH = keccak256("BTC/ETH");

    address public owner;

    constructor() {
        owner = msg.sender;
        // Initialize with placeholder addresses (replace with actual Sepolia Chainlink feeds)
        _addPricePair(BTC_USD, 0x694AA1769357215DE4FAC081bf1f309aDC325306, "BTC/USD", 3600);
        _addPricePair(ETH_USD, 0x694AA1769357215DE4FAC081bf1f309aDC325306, "ETH/USD", 3600);
        _addPricePair(BTC_ETH, 0x694AA1769357215DE4FAC081bf1f309aDC325306, "BTC/ETH", 3600);
    }

    /**
     * @dev Add a new price pair
     * @param pairId Unique identifier for the price pair
     * @param feedAddress Chainlink feed contract address
     * @param description Human-readable description
     * @param heartbeat Maximum age of price data
     */
    function addPricePair(
        bytes32 pairId,
        address feedAddress,
        string calldata description,
        uint256 heartbeat
    ) external {
        require(msg.sender == owner, "Only owner can add price pairs");
        _addPricePair(pairId, feedAddress, description, heartbeat);
    }

    /**
     * @dev Remove a price pair
     * @param pairId Price pair to remove
     */
    function removePricePair(bytes32 pairId) external {
        require(msg.sender == owner, "Only owner can remove price pairs");
        require(pricePairs[pairId].isActive, "Price pair not active");
        pricePairs[pairId].isActive = false;
        delete latestPrices[pairId];
        emit PricePairRemoved(pairId);
    }

    /**
     * @dev Update price for a specific pair
     * @param pairId Price pair identifier
     */
    function updatePrice(bytes32 pairId) external {
        PricePair memory pair = pricePairs[pairId];
        require(pair.isActive, "Price pair not active");

        AggregatorV3Interface priceFeed = AggregatorV3Interface(pair.feedAddress);
        (
            uint80 roundID,
            int256 price,
            ,
            uint256 timestamp,
            uint80 answeredInRound
        ) = priceFeed.latestRoundData();

        require(answeredInRound >= roundID, "Stale price data");
        require(timestamp > 0, "Invalid timestamp");

        // Check if price is not too old
        require(
            block.timestamp - timestamp <= pair.heartbeat,
            "Price data too old"
        );

        latestPrices[pairId] = PriceData({
            price: price,
            timestamp: timestamp,
            roundId: roundID
        });

        emit PriceUpdated(pairId, price, timestamp);
    }

    /**
     * @dev Update all active price pairs
     */
    function updateAllPrices() external {
        _updatePrice(BTC_USD);
        _updatePrice(ETH_USD);
        _updatePrice(BTC_ETH);
    }

    /**
     * @dev Get latest price for a pair
     * @param pairId Price pair identifier
     * @return price Current price
     * @return timestamp Price timestamp
     */
    function getPrice(bytes32 pairId) external view returns (int256 price, uint256 timestamp) {
        PriceData memory priceData = latestPrices[pairId];
        require(priceData.timestamp > 0, "Price not available");
        return (priceData.price, priceData.timestamp);
    }

    /**
     * @dev Get formatted price string for display
     * @param pairId Price pair identifier
     * @return Formatted price string
     */
    function getFormattedPrice(bytes32 pairId) external view returns (string memory) {
        PriceData memory priceData = latestPrices[pairId];
        require(priceData.timestamp > 0, "Price not available");

        // Format price based on pair type
        if (pairId == BTC_USD || pairId == ETH_USD) {
            // USD pairs: format as $X,XXX
            uint256 priceUSD = uint256(priceData.price) / 1e8; // Chainlink prices are 8 decimals
            return string(abi.encodePacked("$", _uintToString(priceUSD)));
        } else if (pairId == BTC_ETH) {
            // BTC/ETH ratio
            uint256 ratio = uint256(priceData.price) / 1e8;
            return _uintToString(ratio);
        }

        return "N/A";
    }

    /**
     * @dev Get all price data for display
     * @return btcPrice BTC/USD price
     * @return ethPrice ETH/USD price
     * @return btcEthRatio BTC/ETH ratio
     * @return timestamp Last update timestamp
     */
    function getAllPrices() external view returns (
        string memory btcPrice,
        string memory ethPrice,
        string memory btcEthRatio,
        uint256 timestamp
    ) {
        btcPrice = _getFormattedPriceSafe(BTC_USD);
        ethPrice = _getFormattedPriceSafe(ETH_USD);
        btcEthRatio = _getFormattedPriceSafe(BTC_ETH);

        // Return the most recent timestamp
        uint256 btcTime = latestPrices[BTC_USD].timestamp;
        uint256 ethTime = latestPrices[ETH_USD].timestamp;
        uint256 ratioTime = latestPrices[BTC_ETH].timestamp;

        timestamp = btcTime > ethTime ? (btcTime > ratioTime ? btcTime : ratioTime) : (ethTime > ratioTime ? ethTime : ratioTime);
    }

    /**
     * @dev Check if price data is stale
     * @param pairId Price pair identifier
     * @return True if price is stale
     */
    function isPriceStale(bytes32 pairId) external view returns (bool) {
        PricePair memory pair = pricePairs[pairId];
        if (!pair.isActive) return true;

        PriceData memory priceData = latestPrices[pairId];
        if (priceData.timestamp == 0) return true;

        return block.timestamp - priceData.timestamp > pair.heartbeat;
    }

    /**
     * @dev Get price pair info
     * @param pairId Price pair identifier
     * @return feedAddress Chainlink feed address
     * @return description Price pair description
     * @return heartbeat Maximum age
     * @return isActive Whether pair is active
     */
    function getPricePair(bytes32 pairId) external view returns (
        address feedAddress,
        string memory description,
        uint256 heartbeat,
        bool isActive
    ) {
        PricePair memory pair = pricePairs[pairId];
        return (pair.feedAddress, pair.description, pair.heartbeat, pair.isActive);
    }

    // Internal functions

    function _addPricePair(
        bytes32 pairId,
        address feedAddress,
        string memory description,
        uint256 heartbeat
    ) internal {
        require(feedAddress != address(0), "Invalid feed address");
        require(bytes(description).length > 0, "Empty description");

        pricePairs[pairId] = PricePair({
            feedAddress: feedAddress,
            description: description,
            heartbeat: heartbeat,
            isActive: true
        });

        emit PricePairAdded(pairId, feedAddress, description);
    }

    function _updatePrice(bytes32 pairId) internal {
        if (!pricePairs[pairId].isActive) return;

        AggregatorV3Interface priceFeed = AggregatorV3Interface(pricePairs[pairId].feedAddress);
        (
            uint80 roundID,
            int256 price,
            ,
            uint256 timestamp,
            uint80 answeredInRound
        ) = priceFeed.latestRoundData();

        if (answeredInRound >= roundID &&
            timestamp > 0 &&
            block.timestamp - timestamp <= pricePairs[pairId].heartbeat) {

            latestPrices[pairId] = PriceData({
                price: price,
                timestamp: timestamp,
                roundId: roundID
            });

            emit PriceUpdated(pairId, price, timestamp);
        }
    }

    function _getFormattedPriceSafe(bytes32 pairId) internal view returns (string memory) {
        if (!pricePairs[pairId].isActive) return "N/A";

        PriceData memory priceData = latestPrices[pairId];
        if (priceData.timestamp == 0) return "N/A";

        if (pairId == BTC_USD || pairId == ETH_USD) {
            uint256 priceUSD = uint256(priceData.price) / 1e8;
            return string(abi.encodePacked("$", _uintToString(priceUSD)));
        } else if (pairId == BTC_ETH) {
            uint256 ratio = uint256(priceData.price) / 1e8;
            return _uintToString(ratio);
        }

        return "N/A";
    }

    function _uintToString(uint256 value) internal pure returns (string memory) {
        if (value == 0) return "0";

        uint256 temp = value;
        uint256 digits;
        while (temp != 0) {
            digits++;
            temp /= 10;
        }

        bytes memory buffer = new bytes(digits);
        while (value != 0) {
            digits -= 1;
            buffer[digits] = bytes1(uint8(48 + uint256(value % 10)));
            value /= 10;
        }

        return string(buffer);
    }
}