"use client";
import { useEffect, useState } from "react";
import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { parseEther, formatEther } from "viem";
import { ConnectButton } from "./ConnectButton";

const ADDR = (process.env.NEXT_PUBLIC_CONTRACT_ADDRESS || "0x0") as `0x${string}`;
const ABI = [
  { name: "create", type: "function", stateMutability: "payable", inputs: [{ name: "name", type: "string" }, { name: "memberFee", type: "uint256" }], outputs: [] },
  { name: "join", type: "function", stateMutability: "payable", inputs: [{ name: "id", type: "uint256" }], outputs: [] },
  { name: "fileClaim", type: "function", stateMutability: "nonpayable", inputs: [{ name: "poolId", type: "uint256" }, { name: "reason", type: "string" }, { name: "amount", type: "uint256" }], outputs: [] },
  { name: "vote", type: "function", stateMutability: "nonpayable", inputs: [{ name: "claimId", type: "uint256" }, { name: "approve", type: "bool" }], outputs: [] },
  { name: "getPool", type: "function", stateMutability: "view", inputs: [{ name: "id", type: "uint256" }], outputs: [{ type: "tuple", components: [{ name: "creator", type: "address" }, { name: "name", type: "string" }, { name: "memberFee", type: "uint256" }, { name: "fund", type: "uint256" }, { name: "memberCount", type: "uint256" }, { name: "createdAt", type: "uint256" }] }] },
  { name: "getClaim", type: "function", stateMutability: "view", inputs: [{ name: "id", type: "uint256" }], outputs: [{ type: "tuple", components: [{ name: "poolId", type: "uint256" }, { name: "claimant", type: "address" }, { name: "reason", type: "string" }, { name: "amount", type: "uint256" }, { name: "yes", type: "uint256" }, { name: "no", type: "uint256" }, { name: "resolved", type: "bool" }, { name: "approved", type: "bool" }, { name: "createdAt", type: "uint256" }] }] },
  { name: "isMember", type: "function", stateMutability: "view", inputs: [{ name: "", type: "uint256" }, { name: "", type: "address" }], outputs: [{ type: "bool" }] },
  { name: "totalPools", type: "function", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { name: "totalClaims", type: "function", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
] as const;
const fmt = (a: string) => `${a.slice(0,6)}...${a.slice(-4)}`;

export default function App() {
  const { address, isConnected } = useAccount();
  const [tab, setTab] = useState<"pool"|"claim"|"create">("pool");
  const [viewId, setViewId] = useState("0");
  const [claimId, setClaimId] = useState("0");
  const [claimForm, setClaimForm] = useState({ reason: "", amount: "10" });
  const [form, setForm] = useState({ name: "", fee: "5", seed: "0" });
  const { data: total, refetch: rTotal } = useReadContract({ address: ADDR, abi: ABI, functionName: "totalPools" });
  const { data: totalClaims } = useReadContract({ address: ADDR, abi: ABI, functionName: "totalClaims" });
  const { data: p, refetch: rP } = useReadContract({ address: ADDR, abi: ABI, functionName: "getPool", args: [BigInt(viewId||"0")] });
  const { data: isMember, refetch: rM } = useReadContract({ address: ADDR, abi: ABI, functionName: "isMember", args: p && address ? [BigInt(viewId), address] : undefined, query: { enabled: !!p && !!address } });
  const { data: cl, refetch: rC } = useReadContract({ address: ADDR, abi: ABI, functionName: "getClaim", args: [BigInt(claimId||"0")] });
  const { writeContract, data: txHash, isPending, reset } = useWriteContract();
  const { isSuccess, isLoading: isConfirming } = useWaitForTransactionReceipt({ hash: txHash, query: { enabled: !!txHash } });
  useEffect(() => { if(!isSuccess) return; rTotal(); rP(); rM(); rC(); reset(); }, [isSuccess]); // eslint-disable-line
  const busy = isPending || isConfirming;

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white flex flex-col">
      <header className="border-b border-gray-800 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3"><span className="text-2xl">🤲</span><span className="font-bold text-lg">Arc Mutual</span><span className="text-xs bg-teal-500/20 text-teal-400 border border-teal-500/30 px-2 py-0.5 rounded-full">{total?.toString() ?? "0"} pools</span></div>
        <ConnectButton />
      </header>
      <main className="flex-1 max-w-xl mx-auto w-full px-4 py-8 space-y-6">
        <div className="text-center"><h1 className="text-4xl font-extrabold bg-gradient-to-br from-teal-400 to-cyan-500 bg-clip-text text-transparent">Mutual Insurance 🤲</h1><p className="text-gray-400 text-sm mt-1">Members pool funds, vote on claims</p></div>
        {busy && <div className="text-center text-sm text-teal-400 bg-teal-500/10 border border-teal-500/20 rounded-xl py-3 animate-pulse">{isPending ? "Confirm in wallet..." : "Processing..."}</div>}
        <div className="flex gap-2">{(["pool","claim","create"] as const).map(t => <button key={t} onClick={() => setTab(t)} className={`flex-1 py-2 rounded-xl text-sm font-semibold capitalize transition-all ${tab===t?"bg-teal-500 text-black":"bg-gray-800 text-gray-400 hover:bg-gray-700"}`}>{t}</button>)}</div>
        {tab === "create" && <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 space-y-4">
          <div className="space-y-1"><label className="text-xs text-gray-500 uppercase tracking-wider">Pool Name</label><input value={form.name} onChange={e=>setForm(f=>({...f,name:e.target.value}))} placeholder="Phone screen cover" className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-teal-500" /></div>
          <div className="grid grid-cols-2 gap-3"><div className="space-y-1"><label className="text-xs text-gray-500 uppercase tracking-wider">Member Fee</label><input value={form.fee} onChange={e=>setForm(f=>({...f,fee:e.target.value}))} type="number" className="w-full bg-gray-800 border border-gray-700 rounded-xl px-3 py-2.5 text-sm focus:outline-none" /></div><div className="space-y-1"><label className="text-xs text-gray-500 uppercase tracking-wider">Seed (USDC)</label><input value={form.seed} onChange={e=>setForm(f=>({...f,seed:e.target.value}))} type="number" className="w-full bg-gray-800 border border-gray-700 rounded-xl px-3 py-2.5 text-sm focus:outline-none" /></div></div>
          <button onClick={()=>writeContract({address:ADDR,abi:ABI,functionName:"create",args:[form.name,parseEther(form.fee||"0")],value:parseEther(form.seed||"0")})} disabled={!isConnected||busy||!form.name} className="w-full py-3 font-bold rounded-xl bg-gradient-to-r from-teal-500 to-cyan-500 text-black hover:opacity-90 disabled:opacity-40">{busy?"...":"Create Pool 🤲"}</button>
        </div>}
        {tab === "pool" && <div className="space-y-4">
          <input value={viewId} onChange={e=>setViewId(e.target.value)} placeholder="Pool ID" type="number" className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-teal-500" />
          {p && <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 space-y-4">
            <div className="flex justify-between items-start"><div><h3 className="font-bold text-lg">{p.name}</h3><p className="text-xs text-gray-500">{p.memberCount.toString()} members</p></div><div className="text-right"><div className="font-bold text-teal-400">{formatEther(p.fund)} USDC</div><div className="text-xs text-gray-500">fund</div></div></div>
            {!isMember ? <button onClick={()=>writeContract({address:ADDR,abi:ABI,functionName:"join",args:[BigInt(viewId)],value:p.memberFee})} disabled={!isConnected||busy} className="w-full py-3 bg-teal-500 text-black font-bold rounded-xl hover:bg-teal-400 disabled:opacity-40">{busy?"...":`Join (${formatEther(p.memberFee)} USDC)`}</button> : <div className="space-y-2 bg-gray-800/50 rounded-xl p-3"><p className="text-xs text-gray-400">File a claim</p><input value={claimForm.reason} onChange={e=>setClaimForm(c=>({...c,reason:e.target.value}))} placeholder="Reason" className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm focus:outline-none" /><div className="flex gap-2"><input value={claimForm.amount} onChange={e=>setClaimForm(c=>({...c,amount:e.target.value}))} type="number" className="flex-1 bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm focus:outline-none" /><button onClick={()=>writeContract({address:ADDR,abi:ABI,functionName:"fileClaim",args:[BigInt(viewId),claimForm.reason,parseEther(claimForm.amount||"0")]})} disabled={busy||!claimForm.reason} className="px-4 py-2 bg-teal-500 text-black font-bold rounded-lg hover:bg-teal-400 disabled:opacity-40 text-sm">{busy?"...":"File"}</button></div></div>}
          </div>}
        </div>}
        {tab === "claim" && <div className="space-y-4">
          <input value={claimId} onChange={e=>setClaimId(e.target.value)} placeholder="Claim ID" type="number" className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-teal-500" />
          {cl && <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 space-y-4">
            <div className="flex justify-between items-start"><div><h3 className="font-bold">{cl.reason}</h3><p className="text-xs text-gray-500">by {fmt(cl.claimant)} · pool #{cl.poolId.toString()}</p></div><span className={`text-xs px-2 py-1 rounded-full font-semibold ${cl.resolved?(cl.approved?"bg-green-500/20 text-green-400":"bg-red-500/20 text-red-400"):"bg-amber-500/20 text-amber-400"}`}>{cl.resolved?(cl.approved?"Approved":"Rejected"):"Voting"}</span></div>
            <div className="text-center"><span className="text-xs text-gray-500">Requested: </span><span className="font-bold text-teal-400">{formatEther(cl.amount)} USDC</span></div>
            <div className="flex justify-between text-sm"><span className="text-green-400">✅ {cl.yes.toString()}</span><span className="text-red-400">❌ {cl.no.toString()}</span></div>
            {!cl.resolved && <div className="flex gap-2"><button onClick={()=>writeContract({address:ADDR,abi:ABI,functionName:"vote",args:[BigInt(claimId),true]})} disabled={busy} className="flex-1 py-2.5 bg-green-500 text-black font-bold rounded-xl hover:bg-green-400 disabled:opacity-40">{busy?"...":"Approve"}</button><button onClick={()=>writeContract({address:ADDR,abi:ABI,functionName:"vote",args:[BigInt(claimId),false]})} disabled={busy} className="flex-1 py-2.5 bg-red-500 text-white font-bold rounded-xl hover:bg-red-400 disabled:opacity-40">{busy?"...":"Reject"}</button></div>}
          </div>}
          <p className="text-center text-xs text-gray-600">{totalClaims?.toString() ?? "0"} claims filed total</p>
        </div>}
      </main>
      <footer className="border-t border-gray-800 py-4 text-center text-gray-600 text-xs">Built on <a href="https://arc.network" target="_blank" rel="noopener noreferrer" className="text-teal-400 hover:underline">Arc Network</a></footer>
    </div>
  );
}
