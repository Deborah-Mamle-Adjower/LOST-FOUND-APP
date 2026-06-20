import React, { useState } from 'react';
import { db } from '../firebase';
import { doc, updateDoc, deleteDoc } from 'firebase/firestore';
import { UserProfile, LostItem, FoundItem } from '../types';
import { 
  Trash2, 
  CheckCheck, 
  MapPin, 
  Calendar, 
  Clock, 
  CheckCircle, 
  XSquare, 
  Tag, 
  Car,
  Search,
  SlidersHorizontal,
  FolderSync
} from 'lucide-react';

interface ItemListProps {
  user: UserProfile;
  lostItems: LostItem[];
  foundItems: FoundItem[];
  onRefresh: () => void;
}

export default function ItemList({ user, lostItems, foundItems, onRefresh }: ItemListProps) {
  const [activeTab, setActiveTab] = useState<'lost' | 'found'>('lost');
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'resolved' | 'cancelled'>('active');

  const handleStatusChange = async (itemId: string, type: 'lost' | 'found', newStatus: 'resolved' | 'cancelled') => {
    try {
      const collectionName = type === 'lost' ? 'lostItems' : 'foundItems';
      const itemRef = doc(db, collectionName, itemId);
      await updateDoc(itemRef, { status: newStatus });
      onRefresh();
    } catch (err) {
      console.error("Error setting item status", err);
    }
  };

  const handleDeleteItem = async (itemId: string, type: 'lost' | 'found') => {
    if (!window.confirm("Are you absolutely sure you want to remove this item report permanently?")) {
      return;
    }
    try {
      const collectionName = type === 'lost' ? 'lostItems' : 'foundItems';
      const itemRef = doc(db, collectionName, itemId);
      await deleteDoc(itemRef);
      onRefresh();
    } catch (err) {
      console.error("Error deleting item report", err);
    }
  };

  // Extract unique categories
  const allCategories = ['All', ...Array.from(new Set([
    ...lostItems.map(i => i.category),
    ...foundItems.map(i => i.category)
  ]))];

  // Filtering lists
  const filteredLost = lostItems.filter((item) => {
    const matchesSearch = item.title.toLowerCase().includes(searchTerm.toLowerCase()) || 
                          item.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          item.locationLost.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory = categoryFilter === 'All' || item.category === categoryFilter;
    const matchesStatus = statusFilter === 'all' || item.status === statusFilter;
    
    // Non-admins see only their own items, OR see everything if exploring but let's restrict to user profile ownership
    const isOwner = user.role === 'admin' || item.passengerId === user.uid;
    const matchesRole = isOwner || item.status === 'lost'; // passengers/drivers can see active lost reports to help match

    return matchesSearch && matchesCategory && matchesStatus && (user.role === 'admin' ? true : isOwner);
  });

  const filteredFound = foundItems.filter((item) => {
    const matchesSearch = item.title.toLowerCase().includes(searchTerm.toLowerCase()) || 
                          item.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          item.locationFound.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory = categoryFilter === 'All' || item.category === categoryFilter;
    const matchesStatus = statusFilter === 'all' || item.status === (statusFilter === 'active' ? 'found' : statusFilter);

    const isOwner = user.role === 'admin' || item.driverId === user.uid;
    return matchesSearch && matchesCategory && matchesStatus && (user.role === 'admin' ? true : isOwner);
  });

  return (
    <div id="item-list-container" className="space-y-4">
      
      {/* Search & Filtering Header */}
      <div className="bg-white border border-neutral-200 rounded-xl p-4 shadow-xs grid grid-cols-1 md:grid-cols-4 gap-3 items-center">
        {/* Search bar */}
        <div className="md:col-span-2 relative">
          <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            id="item-search-input"
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search keywords, descriptions, license plates..."
            className="w-full text-xs pl-9 pr-3.5 py-2.5 bg-neutral-50 border border-neutral-300 rounded-lg focus:outline-neutral-900 font-sans"
          />
        </div>

        {/* Category select */}
        <div>
          <select
            id="item-filter-category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="w-full text-xs px-3 py-2.5 bg-neutral-50 border border-neutral-300 rounded-lg focus:outline-neutral-900 font-sans"
          >
            {allCategories.map(cat => (
              <option key={cat} value={cat}>{cat}</option>
            ))}
          </select>
        </div>

        {/* Status select */}
        <div>
          <select
            id="item-filter-status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as any)}
            className="w-full text-xs px-3 py-2.5 bg-neutral-50 border border-neutral-300 rounded-lg focus:outline-neutral-900 font-sans"
          >
            <option value="active">Active Reports</option>
            <option value="resolved">Resolved / Claimed</option>
            <option value="cancelled">Cancelled</option>
            <option value="all">All Logs Status</option>
          </select>
        </div>
      </div>

      {/* Primary Tab Switcher */}
      <div className="flex border-b border-gray-200">
        <button
          id="tab-btn-lost"
          onClick={() => setActiveTab('lost')}
          className={`px-5 py-2.5 text-xs font-mono font-bold border-b-2 transition-all duration-150 ${
            activeTab === 'lost' 
              ? 'border-neutral-900 text-neutral-900' 
              : 'border-transparent text-neutral-400 hover:text-neutral-700'
          }`}
        >
          My Passenger Lost Reports ({filteredLost.length})
        </button>
        <button
          id="tab-btn-found"
          onClick={() => setActiveTab('found')}
          className={`px-5 py-2.5 text-xs font-mono font-bold border-b-2 transition-all duration-150 ${
            activeTab === 'found' 
              ? 'border-neutral-900 text-neutral-900' 
              : 'border-transparent text-neutral-400 hover:text-neutral-700'
          }`}
        >
          My Driver Found Reports ({filteredFound.length})
        </button>
      </div>

      {/* Items list cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {activeTab === 'lost' ? (
          filteredLost.length === 0 ? (
            <div className="col-span-2 text-center py-12 bg-neutral-50 border border-neutral-100 rounded-xl">
              <FolderSync className="w-8 h-8 text-neutral-300 mx-auto mb-2" />
              <p className="text-xs text-neutral-500 font-sans">No lost reports found matching current filters.</p>
            </div>
          ) : (
            filteredLost.map((item) => (
              <div 
                key={item.id}
                id={`item-card-lost-${item.id}`}
                className="bg-white border border-neutral-200 rounded-xl p-4 shadow-sm hover:shadow-md transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex justify-between items-start gap-2 mb-2">
                    <span className="text-[10px] bg-amber-50 text-amber-900 border border-amber-200 px-2 py-0.5 rounded font-mono font-semibold">
                      {item.category}
                    </span>
                    <span className={`text-[9px] font-mono px-1.5 py-0.5 rounded font-bold uppercase tracking-wider ${
                      item.status === 'lost' ? 'bg-amber-100 text-amber-900 animate-pulse' :
                      item.status === 'resolved' ? 'bg-emerald-100 text-emerald-950' :
                      'bg-neutral-100 text-neutral-600'
                    }`}>
                      {item.status}
                    </span>
                  </div>

                  <h4 className="font-bold text-neutral-900 text-sm">{item.title}</h4>
                  {item.imageUrl && (
                    <div className="mt-2 text-center rounded-lg overflow-hidden border border-neutral-200 bg-neutral-50 h-32 w-full flex items-center justify-center">
                      <img 
                        src={item.imageUrl} 
                        alt={item.title} 
                        className="h-full w-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                    </div>
                  )}
                  <p className="text-xs text-neutral-600 mt-1 lines-ellipsis leading-relaxed font-sans">
                    {item.description}
                  </p>

                  <div className="space-y-1 mt-3 bg-neutral-50 p-2.5 rounded-lg border border-neutral-200 text-[11px] font-mono text-neutral-500">
                    <div className="flex items-center gap-1">
                      <Calendar className="w-3 h-3 text-neutral-400 shrink-0" />
                      Date Lost: {item.dateLost} ({item.timeLost})
                    </div>
                    {item.locationLost && (
                      <div className="flex items-start gap-1">
                        <MapPin className="w-3 h-3 text-neutral-400 shrink-0 mt-0.5" />
                        <span>Route: {item.locationLost}</span>
                      </div>
                    )}
                    {item.carPlateKnown && item.carPlateKnown !== "Unknown" && (
                      <div className="flex items-center gap-1">
                        <Car className="w-3 h-3 text-neutral-400 shrink-0" />
                        Knows Car Plate: {item.carPlateKnown}
                      </div>
                    )}
                  </div>
                </div>

                {/* Report controls */}
                <div className="flex items-center justify-between border-t border-neutral-100 mt-4 pt-3 gap-2">
                  <span className="text-[10px] text-neutral-400 font-mono">
                    Owner: {item.passengerName}
                  </span>
                  
                  <div className="flex items-center gap-1">
                    {item.status === 'lost' && (
                      <>
                        <button
                          id={`btn-cancel-lost-${item.id}`}
                          onClick={() => handleStatusChange(item.id, 'lost', 'cancelled')}
                          className="text-[10px] text-neutral-500 hover:text-neutral-800 bg-neutral-100 hover:bg-neutral-200 font-mono px-2 py-1 rounded transition-colors"
                        >
                          Cancel
                        </button>
                        <button
                          id={`btn-resolve-lost-${item.id}`}
                          onClick={() => handleStatusChange(item.id, 'lost', 'resolved')}
                          className="text-[10px] text-white bg-neutral-900 hover:bg-neutral-800 font-mono px-2.5 py-1 rounded shadow-xs font-semibold hover:shadow-sm"
                        >
                          Mark Claimed
                        </button>
                      </>
                    )}
                    
                    {/* Admin delete bypass */}
                    {(user.role === 'admin' || item.passengerId === user.uid) && (
                      <button
                        id={`btn-delete-lost-${item.id}`}
                        onClick={() => handleDeleteItem(item.id, 'lost')}
                        className="text-neutral-400 hover:text-red-600 p-1.5 rounded hover:bg-rose-50 transition-colors"
                        title="Delete Permanently"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))
          )
        ) : (
          filteredFound.length === 0 ? (
            <div className="col-span-2 text-center py-12 bg-neutral-50 border border-neutral-100 rounded-xl">
              <FolderSync className="w-8 h-8 text-neutral-300 mx-auto mb-2" />
              <p className="text-xs text-neutral-500 font-sans">No found reports reported matching filters.</p>
            </div>
          ) : (
            filteredFound.map((item) => (
              <div 
                key={item.id}
                id={`item-card-found-${item.id}`}
                className="bg-white border border-neutral-200 rounded-xl p-4 shadow-sm hover:shadow-md transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex justify-between items-start gap-2 mb-2">
                    <span className="text-[10px] bg-emerald-50 text-emerald-900 border border-emerald-200 px-2 py-0.5 rounded font-mono font-semibold">
                      {item.category}
                    </span>
                    <span className={`text-[9px] font-mono px-1.5 py-0.5 rounded font-bold uppercase tracking-wider ${
                      item.status === 'found' ? 'bg-emerald-100 text-emerald-950 animate-pulse' :
                      item.status === 'resolved' ? 'bg-neutral-100 text-neutral-600' :
                      'bg-rose-100 text-rose-950'
                    }`}>
                      {item.status}
                    </span>
                  </div>

                  <h4 className="font-bold text-neutral-900 text-sm">{item.title}</h4>
                  {item.imageUrl && (
                    <div className="mt-2 text-center rounded-lg overflow-hidden border border-neutral-200 bg-neutral-50 h-32 w-full flex items-center justify-center">
                      <img 
                        src={item.imageUrl} 
                        alt={item.title} 
                        className="h-full w-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                    </div>
                  )}
                  <p className="text-xs text-neutral-600 mt-1 lines-ellipsis leading-relaxed font-sans">
                    {item.description}
                  </p>

                  <div className="space-y-1 mt-3 bg-neutral-50 p-2.5 rounded-lg border border-neutral-200 text-[11px] font-mono text-neutral-500">
                    <div className="flex items-center gap-1">
                      <Calendar className="w-3 h-3 text-neutral-400 shrink-0" />
                      Date Found: {item.dateFound} ({item.timeFound})
                    </div>
                    <div className="flex items-start gap-1">
                      <MapPin className="w-3 h-3 text-neutral-400 shrink-0 mt-0.5" />
                      <span>Found in car: {item.locationFound}</span>
                    </div>
                    {(item.carModel || item.carPlate) && (
                      <div className="flex items-center gap-1">
                        <Car className="w-3 h-3 text-neutral-400 shrink-0" />
                        Vehicle: {item.carModel || 'Unknown'} [{item.carPlate || 'No Plate'}]
                      </div>
                    )}
                  </div>
                </div>

                {/* Report controls */}
                <div className="flex items-center justify-between border-t border-neutral-100 mt-4 pt-3 gap-2">
                  <span className="text-[10px] text-neutral-400 font-mono">
                    Driver: {item.driverName}
                  </span>
                  
                  <div className="flex items-center gap-1">
                    {item.status === 'found' && (
                      <>
                        <button
                          id={`btn-cancel-found-${item.id}`}
                          onClick={() => handleStatusChange(item.id, 'found', 'cancelled')}
                          className="text-[10px] text-neutral-500 hover:text-neutral-800 bg-neutral-100 hover:bg-neutral-200 font-mono px-2 py-1 rounded transition-colors"
                        >
                          Cancel
                        </button>
                        <button
                          id={`btn-resolve-found-${item.id}`}
                          onClick={() => handleStatusChange(item.id, 'found', 'resolved')}
                          className="text-[10px] text-white bg-neutral-900 hover:bg-neutral-800 font-mono px-2.5 py-1 rounded shadow-xs font-semibold hover:shadow-sm"
                        >
                          Mark Resolved
                        </button>
                      </>
                    )}
                    
                    {/* Admin/Owner delete bypass */}
                    {(user.role === 'admin' || item.driverId === user.uid) && (
                      <button
                        id={`btn-delete-found-${item.id}`}
                        onClick={() => handleDeleteItem(item.id, 'found')}
                        className="text-neutral-400 hover:text-red-600 p-1.5 rounded hover:bg-rose-50 transition-colors"
                        title="Delete Permanently"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))
          )
        )}
      </div>
    </div>
  );
}
