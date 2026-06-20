import React, { useState, useEffect } from 'react';
import { db, auth } from './firebase';
import { collection, getDocs, doc, getDoc, setDoc } from 'firebase/firestore';
import { createUserWithEmailAndPassword, signInWithEmailAndPassword } from 'firebase/auth';
import { UserProfile, LostItem, FoundItem, MatchSuggestion } from './types';
import AuthBar, { TEST_PROFILES } from './components/AuthBar';
import LostForm from './components/LostForm';
import FoundForm from './components/FoundForm';
import MatchesHub from './components/MatchesHub';
import ItemList from './components/ItemList';
import AdminPanel from './components/AdminPanel';
import { 
  PlusCircle, 
  Map, 
  Sparkles, 
  ClipboardList, 
  Database,
  ArrowRight,
  Info,
  Car,
  Bell,
  HelpCircle,
  ShieldCheck,
  Mail,
  Lock,
  User,
  Phone,
  Image as ImageIcon,
  CheckCircle,
  AlertCircle
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export default function App() {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [lostItems, setLostItems] = useState<LostItem[]>([]);
  const [foundItems, setFoundItems] = useState<FoundItem[]>([]);
  const [matches, setMatches] = useState<MatchSuggestion[]>([]);
  const [activeMenuTab, setActiveMenuTab] = useState<'matches' | 'report' | 'items' | 'admin'>('matches');
  const [loadingDb, setLoadingDb] = useState(false);

  // Landing Form States
  const [landingMode, setLandingMode] = useState<'signup' | 'signin'>('signup');
  const [landingEmail, setLandingEmail] = useState('');
  const [landingPassword, setLandingPassword] = useState('');
  const [landingName, setLandingName] = useState('');
  const [landingRole, setLandingRole] = useState<'driver' | 'passenger'>('passenger');
  const [landingPhone, setLandingPhone] = useState('');
  const [landingCarModel, setLandingCarModel] = useState('');
  const [landingCarPlate, setLandingCarPlate] = useState('');
  const [landingError, setLandingError] = useState('');
  const [landingSubmitting, setLandingSubmitting] = useState(false);

  const handleLandingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLandingError('');
    setLandingSubmitting(true);
    localStorage.removeItem('simulated_profile');

    try {
      if (landingMode === 'signup') {
        const userCredential = await createUserWithEmailAndPassword(auth, landingEmail, landingPassword);
        const newProfile: UserProfile = {
          uid: userCredential.user.uid,
          name: landingName || 'New Member',
          email: landingEmail,
          role: landingRole,
          phone: landingPhone,
          createdAt: new Date().toISOString(),
          ...(landingRole === 'driver' ? { carModel: landingCarModel, carPlate: landingCarPlate } : {})
        };
        await setDoc(doc(db, 'users', userCredential.user.uid), newProfile);
        setProfile(newProfile);
      } else {
        const userCredential = await signInWithEmailAndPassword(auth, landingEmail, landingPassword);
        const userDoc = await getDoc(doc(db, 'users', userCredential.user.uid));
        if (userDoc.exists()) {
          setProfile({ uid: userCredential.user.uid, ...userDoc.data() } as UserProfile);
        } else {
          setProfile({
            uid: userCredential.user.uid,
            name: userCredential.user.displayName || userCredential.user.email?.split('@')[0] || 'User',
            email: userCredential.user.email || '',
            role: 'passenger',
            createdAt: new Date().toISOString()
          });
        }
      }
    } catch (err: any) {
      setLandingError(err.message || "Failed to authenticate/register. Please double check password or email.");
    } finally {
      setLandingSubmitting(false);
    }
  };

  // Sync profile defaults or state in local testing (preserves simulated profile session)
  useEffect(() => {
    const localSimulated = localStorage.getItem('simulated_profile');
    if (localSimulated) {
      setProfile(JSON.parse(localSimulated));
    } else {
      // Create passenger sarah automatically to avoid a blank, confusing empty state
      setProfile(TEST_PROFILES[0]);
    }
  }, []);

  // Fetch all collections on initial load / change
  const syncCollections = async () => {
    if (!profile) return;
    setLoadingDb(true);
    try {
      // 1. Fetch lost items
      const lostSnapshot = await getDocs(collection(db, 'lostItems'));
      const lostList: LostItem[] = [];
      lostSnapshot.forEach(doc => {
        lostList.push({ id: doc.id, ...doc.data() } as LostItem);
      });
      setLostItems(lostList.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));

      // 2. Fetch found items
      const foundSnapshot = await getDocs(collection(db, 'foundItems'));
      const foundList: FoundItem[] = [];
      foundSnapshot.forEach(doc => {
        foundList.push({ id: doc.id, ...doc.data() } as FoundItem);
      });
      setFoundItems(foundList.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));

      // 3. Fetch matched elements
      const matchesSnapshot = await getDocs(collection(db, 'matches'));
      const matchesList: MatchSuggestion[] = [];
      matchesSnapshot.forEach(doc => {
        matchesList.push({ id: doc.id, ...doc.data() } as MatchSuggestion);
      });
      setMatches(matchesList);

    } catch (err) {
      console.error("Error synchronizing databases from cloud Firestore", err);
    } finally {
      setLoadingDb(false);
    }
  };

  useEffect(() => {
    syncCollections();
  }, [profile?.uid]);

  const activeMatchesCount = matches.filter(m => {
    if (profile?.role === 'admin') return m.status === 'pending';
    if (profile?.role === 'driver') return m.driverId === profile.uid && m.status === 'pending';
    return m.passengerId === profile?.uid && m.status === 'pending';
  }).length;

  return (
    <div id="full-app-container" className="min-h-screen bg-stone-50 font-sans text-stone-900 selection:bg-neutral-900 selection:text-white">
      
      {/* Top Section: Header & Quick Auth */}
      <AuthBar 
        currentProfile={profile} 
        onUserChanged={(p) => {
          setProfile(p);
          if (p?.role === 'admin') {
            setActiveMenuTab('admin');
          } else {
            setActiveMenuTab('matches');
          }
        }} 
      />

      {/* Primary Container */}
      <main id="primary-main-wrapper" className="max-w-7xl mx-auto px-4 md:px-8 py-6 pb-20 space-y-6">
        
        {/* Intro Banner if user is logged out or demo default */}
        {profile && profile.uid === TEST_PROFILES[0].uid && (
          <div className="bg-gradient-to-r from-amber-50 to-orange-50/80 border border-amber-200 rounded-xl p-4 flex items-start gap-3 text-xs text-amber-900">
            <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold">Evaluating the system?</span> You are logged in as <strong className="font-bold">Sarah (Passenger)</strong>. You can switch roles instantly in the header bar above to view the driver report screen or the admin metrics panel. Click <strong className="font-bold">"Seed Demo Matching Items"</strong> in the admin view to test Gemini AI matching instantly.
            </div>
          </div>
        )}

        {profile ? (
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 items-start">
            
            {/* Left Nav menu list */}
            <div className="lg:col-span-1 space-y-4">
              <div className="bg-white border border-neutral-200 rounded-xl p-4 shadow-xs">
                <div className="text-[10px] font-mono font-bold text-neutral-400 uppercase tracking-widest mb-3">
                  SYSTEM NAVIGATION
                </div>
                <div className="flex flex-col gap-1.5 font-mono text-xs">
                  <button
                    id="menu-btn-matches"
                    onClick={() => setActiveMenuTab('matches')}
                    className={`flex items-center justify-between px-3 py-2.5 rounded-lg transition-all text-left ${
                      activeMenuTab === 'matches'
                        ? 'bg-neutral-950 text-white font-semibold shadow-xs'
                        : 'text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <Sparkles className="w-4 h-4" />
                      Smart AI Matches
                    </span>
                    {activeMatchesCount > 0 && (
                      <span className="bg-amber-500 text-neutral-900 font-bold px-1.5 py-0.5 rounded-full text-[9px] animate-pulse">
                        {activeMatchesCount}
                      </span>
                    )}
                  </button>

                  <button
                    id="menu-btn-report"
                    onClick={() => setActiveMenuTab('report')}
                    className={`flex items-center gap-2 px-3 py-2.5 rounded-lg transition-all text-left ${
                      activeMenuTab === 'report'
                        ? 'bg-neutral-950 text-white font-semibold shadow-xs'
                        : 'text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900'
                    }`}
                  >
                    <PlusCircle className="w-4 h-4" />
                    {profile.role === 'driver' ? 'Report Found Item' : 'Report Lost Item'}
                  </button>

                  <button
                    id="menu-btn-items"
                    onClick={() => setActiveMenuTab('items')}
                    className={`flex items-center gap-2 px-3 py-2.5 rounded-lg transition-all text-left ${
                      activeMenuTab === 'items'
                        ? 'bg-neutral-950 text-white font-semibold shadow-xs'
                        : 'text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900'
                    }`}
                  >
                    <ClipboardList className="w-4 h-4" />
                    My Reported Items
                  </button>

                  {profile.role === 'admin' && (
                    <button
                      id="menu-btn-admin"
                      onClick={() => setActiveMenuTab('admin')}
                      className={`flex items-center gap-2 px-3 py-2.5 rounded-lg transition-all text-left ${
                        activeMenuTab === 'admin'
                          ? 'bg-neutral-950 text-white font-semibold shadow-xs'
                          : 'text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900'
                      }`}
                    >
                      <ShieldCheck className="w-4 h-4 text-pink-500" />
                      Admin Dashboard
                    </button>
                  )}
                </div>
              </div>

              {/* Sidebar Help Card */}
              <div className="bg-neutral-900 text-stone-200 rounded-xl p-4 shadow-sm space-y-2 text-xs">
                <div className="font-mono text-neutral-400 font-semibold tracking-wider flex items-center gap-1">
                  <Bell className="w-3.5 h-3.5 text-amber-500" />
                  REAL-TIME TRIGGERS
                </div>
                <p className="font-sans leading-relaxed text-[11px] text-neutral-300">
                  Item reports instantly index on our servers. Changes to matching patterns trigger email alerts simulation and immediate database updates.
                </p>
                <div className="border-t border-neutral-800 pt-2 text-[10px] text-neutral-400 font-mono">
                  State: Local + Cloud DB
                </div>
              </div>
            </div>

            {/* Right Work Area: Tab Pages inside a Container */}
            <div className="lg:col-span-3 space-y-6">
              
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeMenuTab}
                  initial={{ opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -5 }}
                  transition={{ duration: 0.15 }}
                >
                  {activeMenuTab === 'matches' && (
                    <MatchesHub 
                      user={profile} 
                      lostItems={lostItems} 
                      foundItems={foundItems} 
                      onRefresh={syncCollections} 
                    />
                  )}

                  {activeMenuTab === 'report' && (
                    profile.role === 'driver' ? (
                      <FoundForm user={profile} onSuccess={() => setActiveMenuTab('items')} />
                    ) : (
                      <LostForm user={profile} onSuccess={() => setActiveMenuTab('items')} />
                    )
                  )}

                  {activeMenuTab === 'items' && (
                    <ItemList 
                      user={profile} 
                      lostItems={lostItems} 
                      foundItems={foundItems} 
                      onRefresh={syncCollections} 
                    />
                  )}

                  {activeMenuTab === 'admin' && (
                    <AdminPanel 
                      user={profile} 
                      lostItems={lostItems} 
                      foundItems={foundItems} 
                      matchesCount={matches.length}
                      onRefresh={syncCollections} 
                    />
                  )}
                </motion.div>
              </AnimatePresence>

            </div>

          </div>
        ) : (
          <div className="max-w-5xl mx-auto py-8 lg:py-12">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              
              {/* Left Column: Visual description & feature list */}
              <div id="landing-hero-features" className="lg:col-span-5 space-y-6 text-left">
                <div className="space-y-3">
                  <div className="inline-flex items-center gap-1.5 bg-neutral-900 text-white px-3 py-1 rounded-full font-mono text-[10px] uppercase font-bold tracking-wider">
                    <Sparkles className="w-3.5 h-3.5 text-amber-500 animate-pulse" />
                    Powered by Gemini AI
                  </div>
                  <h2 className="text-3xl lg:text-4xl font-extrabold text-neutral-950 tracking-tight leading-loose">
                    Retrieve Lost Rideshare Items.
                  </h2>
                  <p className="text-sm text-neutral-650 leading-relaxed font-sans">
                    A secure smart confirmation interface designed for drivers & passengers. Recover keys, bags, wallets & devices via high-precision AI semantic matches and real-time triggers.
                  </p>
                </div>

                <div className="space-y-3 mt-6">
                  <div className="flex items-start gap-3 bg-white p-3 rounded-xl border border-neutral-150 shadow-xs">
                    <div className="bg-amber-100 text-amber-900 p-2 rounded-lg shrink-0">
                      <ImageIcon className="w-4 h-4 text-amber-700" />
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-neutral-900">Drag & Drop Image Matching</h4>
                      <p className="text-[11px] text-neutral-500 mt-0.5 leading-relaxed font-sans">
                        Provide clean photos of reported items to assist driver visual search results instantly.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3 bg-white p-3 rounded-xl border border-neutral-150 shadow-xs">
                    <div className="bg-emerald-100 text-emerald-950 p-2 rounded-lg shrink-0">
                      <Sparkles className="w-4 h-4 text-emerald-700" />
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-neutral-900">Precision Smart Engine</h4>
                      <p className="text-[11px] text-neutral-500 mt-0.5 leading-relaxed font-sans">
                        Automatically scans details, categories, schedules, routes, and plates to find potential match identification instantly.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="pt-4 border-t border-neutral-200">
                  <p className="text-[10px] font-mono font-bold text-neutral-400">DEMONSTRATION ACCESS</p>
                  <button
                    id="btn-login-prompt"
                    type="button"
                    onClick={() => {
                      const preset = TEST_PROFILES[0];
                      localStorage.setItem('simulated_profile', JSON.stringify(preset));
                      setProfile(preset);
                    }}
                    className="mt-2 w-full flex items-center justify-between text-xs px-4 py-3 bg-neutral-100 hover:bg-neutral-200 text-neutral-900 border border-neutral-200 rounded-xl font-semibold transition-all group"
                  >
                    <span>Or enters with Demo Passenger Account</span>
                    <ArrowRight className="w-4 h-4 text-neutral-500 transition-transform group-hover:translate-x-1" />
                  </button>
                </div>
              </div>

              {/* Right Column: Register / Sign In container */}
              <div id="landing-auth-form-panel" className="lg:col-span-7 bg-white border border-neutral-200 rounded-2xl p-6 lg:p-8 shadow-sm">
                
                {/* Tabs selection */}
                <div className="flex border-b border-neutral-200 mb-6 font-mono text-xs">
                  <button
                    type="button"
                    id="tab-select-signup"
                    onClick={() => { setLandingMode('signup'); setLandingError(''); }}
                    className={`flex-1 text-center pb-3 border-b-2 font-bold transition-all duration-150 ${
                      landingMode === 'signup'
                        ? 'border-neutral-900 text-neutral-900'
                        : 'border-transparent text-neutral-400 hover:text-neutral-650'
                    }`}
                  >
                    Create Account
                  </button>
                  <button
                    type="button"
                    id="tab-select-signin"
                    onClick={() => { setLandingMode('signin'); setLandingError(''); }}
                    className={`flex-1 text-center pb-3 border-b-2 font-bold transition-all duration-150 ${
                      landingMode === 'signin'
                        ? 'border-neutral-900 text-neutral-900'
                        : 'border-transparent text-neutral-400 hover:text-neutral-650'
                    }`}
                  >
                    Sign In
                  </button>
                </div>

                {landingError && (
                  <div className="bg-rose-50 border border-rose-250 text-rose-800 rounded-xl p-3 text-xs mb-4 flex items-start gap-2 max-w-full break-all">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                    <span className="font-sans font-medium">{landingError}</span>
                  </div>
                )}

                <form onSubmit={handleLandingSubmit} className="space-y-4">
                  {landingMode === 'signup' && (
                    <>
                      <div>
                        <label className="block text-xs font-semibold text-neutral-700 mb-1 flex items-center gap-1.5">
                          <User className="w-3.5 h-3.5 text-neutral-400" />
                          Full Name <span className="text-rose-500">*</span>
                        </label>
                        <input
                          id="landing-setup-name"
                          type="text"
                          required
                          value={landingName}
                          onChange={(e) => setLandingName(e.target.value)}
                          placeholder="e.g. John Doe"
                          className="w-full text-sm px-3.5 py-2.5 bg-neutral-50 border border-neutral-300 rounded-lg focus:outline-neutral-900 font-sans"
                        />
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-semibold text-neutral-700 mb-1">
                            Account Type <span className="text-rose-500">*</span>
                          </label>
                          <select
                            id="landing-setup-role"
                            value={landingRole}
                            onChange={(e) => setLandingRole(e.target.value as 'driver' | 'passenger')}
                            className="w-full text-sm px-3/5 py-2.5 bg-neutral-50 border border-neutral-300 rounded-lg focus:outline-neutral-950 font-sans font-semibold"
                          >
                            <option value="passenger">Passenger (Lost Items)</option>
                            <option value="driver">Rideshare Driver (Found Items)</option>
                          </select>
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-neutral-700 mb-1 flex items-center gap-1.5">
                            <Phone className="w-3.5 h-3.5 text-neutral-400" />
                            Phone Number
                          </label>
                          <input
                            id="landing-setup-phone"
                            type="tel"
                            value={landingPhone}
                            onChange={(e) => setLandingPhone(e.target.value)}
                            placeholder="+1 (555) 000-0000"
                            className="w-full text-sm px-3.5 py-2.5 bg-neutral-50 border border-neutral-300 rounded-lg focus:outline-neutral-900 font-sans"
                          />
                        </div>
                      </div>

                      {landingRole === 'driver' && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 rounded-xl bg-neutral-50 border border-neutral-200 animate-fadeIn">
                          <div>
                            <label className="block text-xs font-semibold text-neutral-700 mb-1 flex items-center gap-1">
                              <Car className="w-3.5 h-3.5 text-neutral-400" />
                              Car Model & Color
                            </label>
                            <input
                              id="landing-setup-carmodel"
                              type="text"
                              required
                              value={landingCarModel}
                              onChange={(e) => setLandingCarModel(e.target.value)}
                              placeholder="e.g. Silver Toyota Prius"
                              className="w-full text-xs px-2.5 py-2 bg-white border border-neutral-300 rounded-md focus:outline-neutral-950"
                            />
                          </div>

                          <div>
                            <label className="block text-xs font-semibold text-neutral-700 mb-1 flex items-center gap-1">
                              <Car className="w-3.5 h-3.5 text-neutral-400" />
                              License Plate No.
                            </label>
                            <input
                              id="landing-setup-carplate"
                              type="text"
                              required
                              value={landingCarPlate}
                              onChange={(e) => setLandingCarPlate(e.target.value)}
                              placeholder="e.g. TX-99B7"
                              className="w-full text-xs px-2.5 py-2 bg-white border border-neutral-300 rounded-md focus:outline-neutral-955"
                            />
                          </div>
                        </div>
                      )}
                    </>
                  )}

                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 mb-1 flex items-center gap-1.5">
                      <Mail className="w-3.5 h-3.5 text-neutral-400" />
                      Email Address <span className="text-rose-500">*</span>
                    </label>
                    <input
                      id="landing-setup-email"
                      type="email"
                      required
                      value={landingEmail}
                      onChange={(e) => setLandingEmail(e.target.value)}
                      placeholder="e.g. you@example.com"
                      className="w-full text-sm px-3.5 py-2.5 bg-neutral-50 border border-neutral-300 rounded-lg focus:outline-neutral-900 font-sans"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 mb-1 flex items-center gap-1.5">
                      <Lock className="w-3.5 h-3.5 text-neutral-400" />
                      Security Password <span className="text-rose-500">*</span>
                    </label>
                    <input
                      id="landing-setup-password"
                      type="password"
                      required
                      value={landingPassword}
                      onChange={(e) => setLandingPassword(e.target.value)}
                      placeholder="At least 6 characters"
                      className="w-full text-sm px-3.5 py-2.5 bg-neutral-50 border border-neutral-300 rounded-lg focus:outline-neutral-900 font-sans"
                    />
                  </div>

                  <button
                    id="landing-btn-submit"
                    type="submit"
                    disabled={landingSubmitting}
                    className="w-full mt-4 bg-neutral-900 hover:bg-neutral-800 text-white font-semibold py-3 rounded-xl text-sm transition-all disabled:bg-neutral-300 flex items-center justify-center gap-1.5 shadow-sm"
                  >
                    {landingSubmitting ? (landingMode === 'signup' ? 'Creating Account...' : 'Signing In...') : (landingMode === 'signup' ? 'Complete Account Creation' : 'Sign In Now')}
                  </button>
                </form>

              </div>

            </div>
          </div>
        )}

      </main>

    </div>
  );
}
