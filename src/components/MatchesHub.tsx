import React, { useState, useEffect } from 'react';
import { db } from '../firebase';
import { collection, query, where, getDocs, doc, writeBatch, addDoc } from 'firebase/firestore';
import { UserProfile, LostItem, FoundItem, MatchSuggestion } from '../types';
import { Sparkles, RefreshCw, CheckCircle, XCircle, Phone, Mail, Award, AlertTriangle, Image as ImageIcon } from 'lucide-react';

interface MatchesHubProps {
  user: UserProfile;
  lostItems: LostItem[];
  foundItems: FoundItem[];
  onRefresh: () => void;
}

export default function MatchesHub({ user, lostItems, foundItems, onRefresh }: MatchesHubProps) {
  const [matches, setMatches] = useState<MatchSuggestion[]>([]);
  const [loading, setLoading] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'err'; text: string } | null>(null);

  // Fetch match documents from Firestore
  const fetchMatchesFromDb = async () => {
    setLoading(true);
    try {
      const q = collection(db, 'matches');
      const querySnapshot = await getDocs(q);
      const fetchedMatches: MatchSuggestion[] = [];
      querySnapshot.forEach((doc) => {
        fetchedMatches.push({ id: doc.id, ...doc.data() } as MatchSuggestion);
      });

      // Filter matches by current user context
      if (user.role === 'admin') {
        setMatches(fetchedMatches.sort((a, b) => b.similarityScore - a.similarityScore));
      } else if (user.role === 'driver') {
        setMatches(fetchedMatches.filter(m => m.driverId === user.uid).sort((a, b) => b.similarityScore - a.similarityScore));
      } else {
        setMatches(fetchedMatches.filter(m => m.passengerId === user.uid).sort((a, b) => b.similarityScore - a.similarityScore));
      }
    } catch (err) {
      console.error("Error reading matches", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMatchesFromDb();
  }, [user.uid, user.role, lostItems, foundItems]);

  // Run the full-text Gemini match identification on backend
  const runSmartMatching = async () => {
    setAnalyzing(true);
    setMessage(null);
    try {
      // Get all active lost and found items
      const activeLost = lostItems.filter(i => i.status === 'lost');
      const activeFound = foundItems.filter(i => i.status === 'found');

      if (activeLost.length === 0 || activeFound.length === 0) {
        setMessage({
          type: 'err',
          text: `Matching requires at least one Active Lost Item AND one Active Found Item to evaluate!`
        });
        setAnalyzing(false);
        return;
      }

      // Call our Express proxy endpoint
      const response = await fetch('/api/match', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lostItems: activeLost, foundItems: activeFound })
      });

      if (!response.ok) {
        throw new Error("Match computation endpoint failed.");
      }

      const data = await response.json();
      const newMatches = data.matches || [];

      if (newMatches.length === 0) {
        setMessage({
          type: 'success',
          text: "Smart AI scanning completed! No new probable matching item pairs identified yet."
        });
      } else {
        // Safe batch insert to matches collection in Firestore
        let addedCount = 0;
        for (const match of newMatches) {
          // Check if this match already exists in our current matches list to avoid duplication
          const exists = matches.some(m => m.lostItemId === match.lostItemId && m.foundItemId === match.foundItemId);
          if (!exists) {
            const docRef = await addDoc(collection(db, 'matches'), match);
            addedCount++;
          }
        }

        setMessage({
          type: 'success',
          text: `Smart AI scan succeeded! Found & cataloged ${addedCount > 0 ? `${addedCount} new` : 'existing'} potential match identification rules!`
        });
        await fetchMatchesFromDb();
      }
    } catch (err) {
      console.error("AI Matching failed:", err);
      setMessage({ type: 'err', text: "Failure encountered during AI Match analysis." });
    } finally {
      setAnalyzing(false);
    }
  };

  // Resolve an item and change status
  const handleResolveMatch = async (match: MatchSuggestion) => {
    try {
      const batch = writeBatch(db);

      // Create doc references
      const matchDocRef = doc(db, 'matches', match.id);
      const lostDocRef = doc(db, 'lostItems', match.lostItemId);
      const foundDocRef = doc(db, 'foundItems', match.foundItemId);

      // Mark items as resolved
      batch.update(matchDocRef, { status: 'accepted' });
      batch.update(lostDocRef, { status: 'resolved' });
      batch.update(foundDocRef, { status: 'resolved' });

      await batch.commit();

      setMessage({ type: 'success', text: "Match officially validated! Both reports marked as resolved." });
      onRefresh();
      await fetchMatchesFromDb();
    } catch (err) {
      console.error("Error resolving match items", err);
      setMessage({ type: 'err', text: "Failed to resolve match." });
    }
  };

  // Reject a potential match identification rule
  const handleRejectMatch = async (matchId: string) => {
    try {
      const matchRef = doc(db, 'matches', matchId);
      const batch = writeBatch(db);
      batch.update(matchRef, { status: 'rejected' });
      await batch.commit();

      setMessage({ type: 'success', text: "Match proposal rejected. It will no longer show as active suggestion." });
      await fetchMatchesFromDb();
    } catch (err) {
      console.error("Error rejecting match", err);
    }
  };

  const activeMatches = matches.filter(m => m.status === 'pending');
  const pastMatches = matches.filter(m => m.status !== 'pending');

  return (
    <div id="matches-hub" className="space-y-6">
      
      {/* Smart Engine Actions */}
      <div className="bg-neutral-900 text-white rounded-xl p-5 shadow-md flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="bg-amber-500/10 text-amber-500 p-2.5 rounded-lg border border-amber-500/20">
            <Sparkles className="w-6 h-6 animate-pulse" />
          </div>
          <div>
            <h2 className="text-base font-bold tracking-tight">Gemini AI Smart Matching Connection</h2>
            <p className="text-xs text-neutral-400 mt-1 max-w-xl">
              Our backend matches driver findings against passenger losses by analyzing descriptions, pickup routing, vehicle details, and categories semantically.
            </p>
          </div>
        </div>

        <button
          id="btn-trigger-ai-match"
          onClick={runSmartMatching}
          disabled={analyzing}
          className="flex items-center justify-center gap-1.5 self-end md:self-center bg-white hover:bg-neutral-100 text-neutral-900 font-semibold px-4 py-2 rounded-lg text-xs font-mono transition-all duration-150 disabled:bg-neutral-700 disabled:text-neutral-400 cursor-pointer"
        >
          {analyzing ? (
            <>
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              AI Analyzing Reports...
            </>
          ) : (
            <>
              <Sparkles className="w-3.5 h-3.5 text-amber-600" />
              Trigger AI Match Search
            </>
          )}
        </button>
      </div>

      {/* Message alerts */}
      {message && (
        <div
          id="match-panel-message"
          className={`p-3.5 rounded-lg text-xs border flex items-center gap-2 ${
            message.type === 'success' 
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200' 
              : 'bg-rose-50 text-rose-800 border-rose-200'
          }`}
        >
          {message.type === 'success' ? (
            <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
          )}
          <span className="font-sans font-medium">{message.text}</span>
        </div>
      )}

      {/* Active Potential Matches Identified */}
      <div className="space-y-3">
        <div className="flex items-center justify-between border-b border-gray-200 pb-2">
          <h3 className="font-bold text-neutral-900 text-sm flex items-center gap-1.5">
            <span>Potential Matches Identified ({activeMatches.length})</span>
            {activeMatches.length > 0 && (
              <span className="bg-amber-100 text-amber-900 text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded-full animate-pulse">
                ACTION REQUIRED
              </span>
            )}
          </h3>
          <button
            id="btn-manual-sync-matches"
            onClick={fetchMatchesFromDb}
            disabled={loading}
            className="text-xs text-neutral-500 hover:text-neutral-800 flex items-center gap-1 transition-colors"
          >
            <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
            Sync Database
          </button>
        </div>

        {loading && activeMatches.length === 0 ? (
          <div className="text-center py-8 text-xs text-neutral-500 font-mono">
            Loading database match identifications...
          </div>
        ) : activeMatches.length === 0 ? (
          <div className="bg-neutral-50 border border-neutral-100 rounded-xl p-8 text-center">
            <Sparkles className="w-8 h-8 text-neutral-300 mx-auto mb-2" />
            <p className="text-xs text-neutral-500 font-sans">
              No pending potential matches identified for your reported items.
            </p>
            <p className="text-[11px] text-neutral-400 mt-1">
              Try clicking the <strong className="font-semibold text-neutral-600">Trigger AI Match Search</strong> button above to analyze database items with Gemini AI.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4">
            {activeMatches.map((match) => {
              const scoreBgColor = 
                match.similarityScore >= 85 ? 'bg-emerald-100 text-emerald-900 border-emerald-300' :
                match.similarityScore >= 70 ? 'bg-amber-100 text-amber-900 border-amber-300' :
                'bg-blue-100 text-blue-950 border-blue-300';

              const correspondingLost = lostItems.find(l => l.id === match.lostItemId);
              const correspondingFound = foundItems.find(f => f.id === match.foundItemId);

              return (
                <div 
                  key={match.id}
                  id={`match-card-${match.id}`}
                  className="bg-white border border-neutral-200 rounded-xl p-5 shadow-xs hover:shadow-md transition-all duration-200"
                >
                  <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 border-b border-neutral-100 pb-3.5 mb-3.5">
                    {/* Items connected */}
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[11px] font-mono bg-neutral-100 border border-neutral-200 px-1.5 py-0.5 rounded text-neutral-600 font-medium">
                          MATCHING RULES IDENTIFIED
                        </span>
                        <div className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded border ${scoreBgColor}`}>
                          Score: {match.similarityScore}%
                        </div>
                      </div>

                      <div className="mt-2 text-sm text-neutral-900 flex flex-wrap items-center gap-1.5">
                        <span className="font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                          Lost: "{match.lostItemTitle}"
                        </span>
                        <span className="text-neutral-400 font-mono text-xs">&harr;</span>
                        <span className="font-semibold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                          Found: "{match.foundItemTitle}"
                        </span>
                      </div>
                    </div>

                    {/* Quick validation actions */}
                    <div className="flex items-center gap-2 self-end md:self-start">
                      <button
                        id={`btn-reject-match-${match.id}`}
                        onClick={() => handleRejectMatch(match.id)}
                        className="flex items-center gap-1 text-[11px] text-neutral-500 hover:text-red-700 bg-neutral-50 hover:bg-neutral-100 border border-neutral-200 px-2.5 py-1.5 rounded-lg transition-colors font-mono"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        Reject
                      </button>
                      <button
                        id={`btn-validate-match-${match.id}`}
                        onClick={() => handleResolveMatch(match)}
                        className="flex items-center gap-1 text-[11px] bg-neutral-900 hover:bg-neutral-800 text-white px-3 py-1.5 rounded-lg font-mono font-semibold shadow-xs"
                      >
                        <CheckCircle className="w-3.5 h-3.5" />
                        Validate & Resolve
                      </button>
                    </div>
                  </div>

                  {/* Images side-by-side if available */}
                  {(correspondingLost?.imageUrl || correspondingFound?.imageUrl) && (
                    <div id={`match-photos-${match.id}`} className="grid grid-cols-2 gap-3 mb-4">
                      <div>
                        <div className="text-[10px] font-mono text-neutral-400 mb-1">Passenger Item Photo:</div>
                        {correspondingLost?.imageUrl ? (
                          <div className="h-28 w-full bg-neutral-50 rounded-lg overflow-hidden border border-neutral-200 flex items-center justify-center">
                            <img 
                              src={correspondingLost.imageUrl} 
                              alt="Lost item" 
                              className="h-full w-full object-cover"
                              referrerPolicy="no-referrer"
                            />
                          </div>
                        ) : (
                          <div className="h-28 w-full bg-neutral-50 rounded-lg border border-dashed border-neutral-200 flex flex-col items-center justify-center text-neutral-400 p-2">
                            <ImageIcon className="w-5 h-5 mb-1 text-neutral-300" />
                            <span className="text-[9px] text-center">No photo attached</span>
                          </div>
                        )}
                      </div>

                      <div>
                        <div className="text-[10px] font-mono text-neutral-400 mb-1">Driver Item Photo:</div>
                        {correspondingFound?.imageUrl ? (
                          <div className="h-28 w-full bg-neutral-50 rounded-lg overflow-hidden border border-neutral-200 flex items-center justify-center">
                            <img 
                              src={correspondingFound.imageUrl} 
                              alt="Found item" 
                              className="h-full w-full object-cover"
                              referrerPolicy="no-referrer"
                            />
                          </div>
                        ) : (
                          <div className="h-28 w-full bg-neutral-50 rounded-lg border border-dashed border-neutral-200 flex flex-col items-center justify-center text-neutral-400 p-2">
                            <ImageIcon className="w-5 h-5 mb-1 text-neutral-300" />
                            <span className="text-[9px] text-center">No photo attached</span>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* AI match description reason */}
                  <div className="bg-neutral-50 p-3.5 rounded-lg border border-neutral-200 mb-4 font-sans">
                    <div className="text-[11px] font-mono font-semibold text-neutral-500 mb-1 flex items-center gap-1">
                      <Sparkles className="w-3 h-3 text-amber-500" />
                      Gemini Match Reasoning:
                    </div>
                    <p className="text-xs text-neutral-700 leading-relaxed font-sans italic">
                      "{match.matchingReason}"
                    </p>
                  </div>

                  {/* Contact section */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs border-t border-neutral-100 pt-3">
                    <div className="p-2.5 bg-amber-50/40 rounded-lg border border-amber-100">
                      <div className="font-bold text-amber-900 mb-1 font-mono text-[10px] uppercase">
                        Passenger Details
                      </div>
                      <div className="text-neutral-700 font-medium">ID: {match.passengerId}</div>
                      <div className="text-neutral-500 flex items-center gap-1 mt-0.5">
                        <Mail className="w-3 h-3 text-neutral-400" />
                        {match.passengerContact || 'Unavailable'}
                      </div>
                    </div>

                    <div className="p-2.5 bg-emerald-50/40 rounded-lg border border-emerald-100">
                      <div className="font-bold text-emerald-900 mb-1 font-mono text-[10px] uppercase">
                        Driver Details
                      </div>
                      <div className="text-neutral-700 font-medium font-sans">ID: {match.driverId}</div>
                      <div className="text-neutral-500 flex items-center gap-1 mt-0.5">
                        <Mail className="w-3 h-3 text-neutral-400" />
                        {match.driverContact || 'Unavailable'}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Resolved Match Archives */}
      {pastMatches.length > 0 && (
        <div className="border-t border-neutral-200 pt-6">
          <h4 className="font-bold text-neutral-700 text-xs uppercase tracking-wider mb-3">
            Match History Archive ({pastMatches.length})
          </h4>
          <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
            {pastMatches.map((match) => {
              const isAccepted = match.status === 'accepted';
              return (
                <div 
                  key={match.id}
                  className="bg-neutral-50 border border-neutral-200 rounded-lg p-3 text-xs flex justify-between items-center gap-3"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-neutral-800">
                        {match.lostItemTitle} &harr; {match.foundItemTitle}
                      </span>
                      <span className={`text-[10px] px-1.5 py-0.5 rounded font-mono ${
                        isAccepted ? 'bg-emerald-100 text-emerald-800' : 'bg-neutral-200 text-neutral-600'
                      }`}>
                        {isAccepted ? 'Validated & Returned' : 'Rejected Pattern'}
                      </span>
                    </div>
                    <p className="text-[11px] text-neutral-500 italic mt-0.5 font-mono">
                      Analyzed matching score: {match.similarityScore}%
                    </p>
                  </div>
                  <div className="text-[10px] text-neutral-400 font-mono">
                    {new Date(match.createdAt).toLocaleDateString()}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
