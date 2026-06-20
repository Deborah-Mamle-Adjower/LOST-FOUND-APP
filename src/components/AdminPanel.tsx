import React, { useState } from 'react';
import { db } from '../firebase';
import { collection, addDoc, getDocs, writeBatch, doc, updateDoc } from 'firebase/firestore';
import { UserProfile, LostItem, FoundItem, MatchSuggestion } from '../types';
import { Shield, Database, PlusCircle, AlertCircle, RefreshCw, BarChart2, Star } from 'lucide-react';

interface AdminPanelProps {
  user: UserProfile;
  lostItems: LostItem[];
  foundItems: FoundItem[];
  matchesCount: number;
  onRefresh: () => void;
}

export default function AdminPanel({ user, lostItems, foundItems, matchesCount, onRefresh }: AdminPanelProps) {
  const [seeding, setSeeding] = useState(false);
  const [seedSuccess, setSeedSuccess] = useState(false);

  const seedSampleData = async () => {
    setSeeding(true);
    try {
      // Clean previous preset data if required, or simply append
      const sampleLost: Omit<LostItem, 'id'>[] = [
        {
          passengerId: "test-passenger-sarah",
          passengerName: "Sarah Jenkins",
          passengerContact: "+1 (555) 321-7654",
          title: "Black leather Kate Spade slim wallet",
          description: "Kate Spade brand, zipper is slightly loose, contains standard insurance card and student ID for Sarah J.",
          category: "Wallets, Purses & Cash",
          dateLost: "2026-06-18",
          timeLost: "21:30",
          locationLost: "Dropped off near downtown hotel Hilton",
          status: "lost",
          createdAt: new Date().toISOString()
        },
        {
          passengerId: "test-passenger-sarah",
          passengerName: "Sarah Jenkins",
          passengerContact: "sarah@passenger.com",
          title: "Silver Apple Watch Series 8",
          description: "41mm size, has a dark green silicone sport loop strip band. Low battery probably, screen has zero scratches.",
          category: "Phones & Electronics",
          dateLost: "2026-06-19",
          timeLost: "08:15",
          locationLost: "Ride from West Austin to downtown coffeeshop",
          status: "lost",
          createdAt: new Date().toISOString()
        }
      ];

      const sampleFound: Omit<FoundItem, 'id'>[] = [
        {
          driverId: "test-driver-robert",
          driverName: "Robert Miller",
          driverContact: "+1 (555) 987-6543",
          title: "Designer dark leather ladies cardholder",
          description: "Looks like Kate Spade or similar black small leather wallet. Found dropped beside back door floorboard.",
          category: "Wallets, Purses & Cash",
          dateFound: "2026-06-18",
          timeFound: "23:00",
          locationFound: "Under the driver-side rear passenger seat mat",
          status: "found",
          createdAt: new Date().toISOString()
        },
        {
          driverId: "test-driver-robert",
          driverName: "Robert Miller",
          driverContact: "+1 (555) 987-6543",
          title: "Smart watch with green band",
          description: "Apple watch or similar fitness tracker watch, silver casing, matches with teal / dark green wristband.",
          category: "Phones & Electronics",
          dateFound: "2026-06-19",
          timeFound: "09:30",
          locationFound: "Cup holder in the center console back panel",
          status: "found",
          createdAt: new Date().toISOString()
        }
      ];

      // Add standard Firestore inserts
      for (const item of sampleLost) {
        const docRef = await addDoc(collection(db, 'lostItems'), item);
        await updateDoc(doc(db, 'lostItems', docRef.id), { id: docRef.id });
      }

      for (const item of sampleFound) {
        const docRef = await addDoc(collection(db, 'foundItems'), item);
        await updateDoc(doc(db, 'foundItems', docRef.id), { id: docRef.id });
      }

      setSeedSuccess(true);
      onRefresh();
      setTimeout(() => setSeedSuccess(false), 3000);
    } catch (err) {
      console.error("Failed to seed dummy data: ", err);
    } finally {
      setSeeding(false);
    }
  };

  const activeLost = lostItems.filter(i => i.status === 'lost').length;
  const resolvedLost = lostItems.filter(i => i.status === 'resolved').length;
  const activeFound = foundItems.filter(i => i.status === 'found').length;
  const resolvedFound = foundItems.filter(i => i.status === 'resolved').length;

  return (
    <div id="admin-panel" className="bg-neutral-50 border border-neutral-200 rounded-xl p-6 space-y-6">
      <div className="flex items-center justify-between border-b border-neutral-200 pb-3">
        <div className="flex items-center gap-2">
          <Shield className="w-5 h-5 text-neutral-800" />
          <div>
            <h3 className="text-sm font-bold text-neutral-900">Admin Control Center</h3>
            <p className="text-[11px] text-neutral-500 font-mono">System Telemetry & Database Seeding Tools</p>
          </div>
        </div>
        <span className="text-[10px] font-mono bg-pink-50 text-pink-700 border border-pink-200 px-2.5 py-1 rounded font-semibold uppercase">
          Authorization: {user.role}
        </span>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white border border-neutral-200 rounded-lg p-3 shadow-xs">
          <div className="text-[10px] font-mono text-neutral-400 uppercase">Active Lost</div>
          <div className="text-xl font-bold text-neutral-800 font-mono mt-0.5">{activeLost}</div>
          <div className="text-[10px] text-neutral-500 mt-1 font-sans">{resolvedLost} resolved historically</div>
        </div>

        <div className="bg-white border border-neutral-200 rounded-lg p-3 shadow-xs">
          <div className="text-[10px] font-mono text-neutral-400 uppercase">Active Found</div>
          <div className="text-xl font-bold text-neutral-800 font-mono mt-0.5">{activeFound}</div>
          <div className="text-[10px] text-neutral-500 mt-1 font-sans">{resolvedFound} claimed historically</div>
        </div>

        <div className="bg-white border border-neutral-200 rounded-lg p-3 shadow-xs">
          <div className="text-[10px] font-mono text-neutral-400 uppercase">Computed Matches</div>
          <div className="text-xl font-bold text-neutral-800 font-mono mt-0.5">{matchesCount}</div>
          <div className="text-[10px] text-neutral-500 mt-1 font-sans">AI & Heuristics combined</div>
        </div>

        <div className="bg-white border border-neutral-200 rounded-lg p-3 shadow-xs flex flex-col justify-between">
          <div className="text-[10px] font-mono text-neutral-400 uppercase">L&F Healthy Status</div>
          <div className="text-xs font-semibold text-emerald-700 font-mono mt-1 flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
            STABLE LIVE
          </div>
        </div>
      </div>

      {/* Seeder Tools */}
      <div className="bg-white border border-neutral-200 rounded-lg p-4 space-y-3 shadow-xs">
        <h4 className="text-xs font-bold text-neutral-800 flex items-center gap-1">
          <Database className="w-3.5 h-3.5 text-neutral-500" />
          Interactive Quick-Seed Database helper
        </h4>
        <p className="text-xs text-neutral-500 leading-relaxed font-sans">
          Testing smart match systems is easiest when you have matching data! Clocking this button automatically inserts 2 lost reports for Passenger <strong className="font-semibold text-neutral-700">Sarah</strong> and 2 matching found items for Driver <strong className="font-semibold text-neutral-700">Robert</strong>.
        </p>

        {seedSuccess && (
          <div className="bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs p-2.5 rounded-lg font-medium animate-fadeIn">
            Database seeded beautifully! Proceed to the Matches tab or Driver/Passenger boards to see them.
          </div>
        )}

        <button
          id="btn-seed-sample-data"
          onClick={seedSampleData}
          disabled={seeding}
          className="flex items-center gap-1.5 text-xs bg-neutral-900 hover:bg-neutral-800 text-white font-semibold font-mono px-4 py-2.5 rounded-lg transition-all shadow-xs cursor-pointer"
        >
          {seeding ? (
            <>
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              Seeding Matching Pairs...
            </>
          ) : (
            <>
              <PlusCircle className="w-3.5 h-3.5" />
              Seed Demo Matching Items
            </>
          )}
        </button>
      </div>
    </div>
  );
}
