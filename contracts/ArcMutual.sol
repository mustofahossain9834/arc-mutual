// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;
// Mutual insurance: members pay into a pool. A member files a claim; other members vote; if approved, paid out.
contract ArcMutual {
    struct Pool { address creator; string name; uint256 memberFee; uint256 fund; uint256 memberCount; uint256 createdAt; }
    Pool[] public pools;
    mapping(uint256 => mapping(address => bool)) public isMember;
    mapping(uint256 => address[]) public members;
    struct Claim { uint256 poolId; address claimant; string reason; uint256 amount; uint256 yes; uint256 no; bool resolved; bool approved; uint256 createdAt; }
    Claim[] public claims;
    mapping(uint256 => mapping(address => bool)) public voted;
    event PoolCreated(uint256 indexed id, address creator, string name);
    event Joined(uint256 indexed id, address member);
    event ClaimFiled(uint256 indexed claimId, uint256 poolId, address claimant, uint256 amount);
    event ClaimResolved(uint256 indexed claimId, bool approved);
    function create(string calldata name, uint256 memberFee) external payable {
        pools.push(Pool(msg.sender, name, memberFee, msg.value, 0, block.timestamp));
        emit PoolCreated(pools.length-1, msg.sender, name);
    }
    function join(uint256 id) external payable {
        Pool storage p = pools[id];
        require(!isMember[id][msg.sender] && msg.value == p.memberFee, "Cannot join");
        isMember[id][msg.sender] = true; members[id].push(msg.sender); p.memberCount++; p.fund += msg.value;
        emit Joined(id, msg.sender);
    }
    function fileClaim(uint256 poolId, string calldata reason, uint256 amount) external {
        require(isMember[poolId][msg.sender], "Not member");
        require(amount <= pools[poolId].fund, "Exceeds fund");
        claims.push(Claim(poolId, msg.sender, reason, amount, 0, 0, false, false, block.timestamp));
        emit ClaimFiled(claims.length-1, poolId, msg.sender, amount);
    }
    function vote(uint256 claimId, bool approve) external {
        Claim storage c = claims[claimId];
        require(isMember[c.poolId][msg.sender] && !voted[claimId][msg.sender] && !c.resolved, "Cannot vote");
        require(msg.sender != c.claimant, "No self-vote");
        voted[claimId][msg.sender] = true;
        if (approve) c.yes++; else c.no++;
        uint256 totalVoters = pools[c.poolId].memberCount - 1;
        if (c.yes + c.no >= totalVoters || c.yes > totalVoters/2) _resolve(claimId);
    }
    function _resolve(uint256 claimId) internal {
        Claim storage c = claims[claimId];
        if (c.resolved) return;
        c.resolved = true;
        c.approved = c.yes > c.no;
        if (c.approved) {
            Pool storage p = pools[c.poolId];
            uint256 amt = c.amount > p.fund ? p.fund : c.amount;
            p.fund -= amt;
            (bool ok,) = payable(c.claimant).call{value: amt}(""); require(ok,"f");
        }
        emit ClaimResolved(claimId, c.approved);
    }
    function getPool(uint256 id) external view returns (Pool memory) { return pools[id]; }
    function getClaim(uint256 id) external view returns (Claim memory) { return claims[id]; }
    function getMembers(uint256 id) external view returns (address[] memory) { return members[id]; }
    function totalPools() external view returns (uint256) { return pools.length; }
    function totalClaims() external view returns (uint256) { return claims.length; }
}