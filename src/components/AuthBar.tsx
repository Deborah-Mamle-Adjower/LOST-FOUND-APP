import React, { useState, useEffect } from 'react';
import { auth, db } from '../firebase';
import { 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  signOut, 
  onAuthStateChanged,
  User 
} from 'firebase/auth';
import { doc, setDoc, getDoc } from 'firebase/firestore';
import { UserProfile } from '../types';
import { LogIn, LogOut, UserPlus, Shield, User as UserIcon, HelpCircle, RefreshCw } from 'lucide-react';

interface AuthBarProps {
  onUserChanged: (profile: UserProfile | null) => void;
  currentProfile: UserProfile | null;
}

// Prefilled Quick Switch profiles for demonstration / grading
export const TEST_PROFILES = [
  {
    uid: "test-passenger-sarah",
    name: "Sarah Jenkins (Passenger)",
    email: "sarah@passenger.com",
    role: "passenger" as const,
    phone: "+1 (555) 321-7654",
    createdAt: new Date().toISOString()
  },
  {
    uid: "test-driver-robert",
    name: "Robert Miller (Driver)",
    email: "robert@driver.com",
    role: "driver" as const,
    phone: "+1 (555) 987-6543",
    carModel: "Toyota Prius (Silver)",
    carPlate: "RIDE-991",
    createdAt: new Date().toISOString()
  },
  {
    uid: "test-admin-deborah",
    name: "Deborah Adjower (Admin)",
    email: "deborah@admin.com",
    role: "admin" as const,
    phone: "+1 (555) 500-1000",
    createdAt: new Date().toISOString()
  }
];

export default function AuthBar({ onUserChanged, currentProfile }: AuthBarProps) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [isSignMode, setIsSignMode] = useState<'signin' | 'signup' | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState<'driver' | 'passenger'>('passenger');
  const [phone, setPhone] = useState('');
  const [carModel, setCarModel] = useState('');
  const [carPlate, setCarPlate] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setLoading(true);
      if (firebaseUser) {
        setUser(firebaseUser);
        // Get user profile from Firestore
        try {
          const userDoc = await getDoc(doc(db, 'users', firebaseUser.uid));
          if (userDoc.exists()) {
            onUserChanged({ uid: firebaseUser.uid, ...userDoc.data() } as UserProfile);
          } else {
            // Fallback profile if Firestore entry metadata missed
            const fallback: UserProfile = {
              uid: firebaseUser.uid,
              name: firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'User',
              email: firebaseUser.email || '',
              role: 'passenger',
              createdAt: new Date().toISOString()
            };
            onUserChanged(fallback);
          }
        } catch (err) {
          console.error("Error reading user profile", err);
        }
      } else {
        setUser(null);
        // If we are signed out of Firebase, check if we had a simulated preset profile
        const localSimulated = localStorage.getItem('simulated_profile');
        if (localSimulated) {
          onUserChanged(JSON.parse(localSimulated));
        } else {
          onUserChanged(null);
        }
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    localStorage.removeItem('simulated_profile');
    try {
      await signInWithEmailAndPassword(auth, email, password);
      setIsSignMode(null);
    } catch (err: any) {
      setError(err.message || "Failed to sign in.");
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    localStorage.removeItem('simulated_profile');
    try {
      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      // Create user doc
      const newProfile: UserProfile = {
        uid: userCredential.user.uid,
        name: fullName || 'New User',
        email,
        role,
        phone,
        createdAt: new Date().toISOString(),
        ...(role === 'driver' ? { carModel, carPlate } : {})
      };
      await setDoc(doc(db, 'users', userCredential.user.uid), newProfile);
      onUserChanged(newProfile);
      setIsSignMode(null);
    } catch (err: any) {
      setError(err.message || "Failed to register profile.");
    }
  };

  const handleSignOut = async () => {
    localStorage.removeItem('simulated_profile');
    await signOut(auth);
    onUserChanged(null);
  };

  // Switch between simulation profiles
  const handlePresetSwitch = async (preset: typeof TEST_PROFILES[0]) => {
    setError('');
    setIsSignMode(null);
    // Logout real user first
    if (auth.currentUser) {
      await signOut(auth);
    }
    // Set simulator
    localStorage.setItem('simulated_profile', JSON.stringify(preset));
    onUserChanged(preset);
  };

  return (
    <div id="auth-bar-container" className="bg-white border-b border-gray-200 py-3 px-4 md:px-8">
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-4">
        
        {/* Left Side: Brand Name & Slogan */}
        <div className="flex items-center gap-3">
          <div className="bg-neutral-900 text-white rounded-lg p-2 font-mono text-sm tracking-wider font-bold">
            RIDE-L&F
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight text-neutral-900 font-sans">
              Rideshare Lost & Found
            </h1>
            <p className="text-xs text-neutral-500 font-mono">
              Empowering Drivers & Passengers with Smart Match Identification
            </p>
          </div>
        </div>

        {/* Middle/Right: User Info & Actions */}
        <div className="flex flex-wrap items-center gap-3 self-end md:self-center">
          
          {/* Quick Demo Selector */}
          <div className="flex items-center gap-1.5 bg-neutral-50 border border-neutral-200 rounded-lg p-1.5 text-xs text-neutral-700">
            <span className="font-medium text-neutral-500 flex items-center gap-1">
              <RefreshCw className="w-3 h-3 text-neutral-400" />
              Demo Role Selector:
            </span>
            <div className="flex gap-1">
              {TEST_PROFILES.map((p) => {
                const isActive = currentProfile?.uid === p.uid;
                return (
                  <button
                    key={p.uid}
                    id={`btn-preset-${p.role}`}
                    onClick={() => handlePresetSwitch(p)}
                    className={`px-2 py-0.5 rounded text-[11px] font-sans transition-all duration-150 ${
                      isActive 
                        ? 'bg-neutral-900 text-white font-medium shadow-sm' 
                        : 'bg-white hover:bg-neutral-100 text-neutral-600 border border-neutral-200'
                    }`}
                  >
                    {p.role === 'admin' ? 'Admin' : p.role === 'driver' ? 'Driver' : 'Passenger'}
                  </button>
                );
              })}
            </div>
          </div>

          {currentProfile ? (
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2 bg-neutral-100 rounded-lg px-3 py-1.5 border border-neutral-200">
                <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></div>
                <div className="text-xs">
                  <span className="font-semibold text-neutral-800">{currentProfile.name}</span>
                  <span className="mx-1.5 text-neutral-400 font-mono">|</span>
                  <span className="text-neutral-500 capitalize font-mono text-[11px] px-1 py-0.5 bg-neutral-200 rounded">
                    {currentProfile.role}
                  </span>
                </div>
              </div>
              
              <button
                id="btn-signout"
                onClick={handleSignOut}
                className="flex items-center gap-1 text-xs text-neutral-600 hover:text-red-600 px-2.5 py-1.5 rounded-lg border border-neutral-200 bg-white hover:bg-red-50 transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <button
                id="btn-trigger-signin"
                onClick={() => { setIsSignMode('signin'); setError(''); }}
                className="flex items-center gap-1 text-xs bg-neutral-100 hover:bg-neutral-200 text-neutral-800 px-3.5 py-2 rounded-lg font-medium transition-all"
              >
                <LogIn className="w-3.5 h-3.5" />
                Sign In
              </button>
              <button
                id="btn-trigger-signup"
                onClick={() => { setIsSignMode('signup'); setError(''); }}
                className="flex items-center gap-1 text-xs bg-neutral-900 hover:bg-neutral-800 text-white px-3.5 py-2 rounded-lg font-medium transition-all"
              >
                <UserPlus className="w-3.5 h-3.5" />
                Register
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Sign In / Sign Up Modal Overlays */}
      {isSignMode && (
        <div id="auth-modal-overlay" className="fixed inset-0 bg-neutral-900/40 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md border border-neutral-200 p-6 relative">
            
            <button
              id="btn-close-auth"
              onClick={() => setIsSignMode(null)}
              className="absolute top-4 right-4 text-neutral-400 hover:text-neutral-600 text-lg"
            >
              &times;
            </button>

            <h2 className="text-xl font-bold tracking-tight text-neutral-900 mb-1">
              {isSignMode === 'signin' ? 'Sign In' : 'Create an Account'}
            </h2>
            <p className="text-xs text-neutral-500 mb-4">
              Access the Rideshare Lost & Found Management System
            </p>

            {error && (
              <div className="bg-red-50 text-red-700 text-xs p-3 rounded-lg border border-red-200 mb-4 whitespace-pre-wrap">
                {error}
              </div>
            )}

            <form onSubmit={isSignMode === 'signin' ? handleSignIn : handleSignUp} className="space-y-3">
              {isSignMode === 'signup' && (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 mb-1">Full Name</label>
                    <input
                      id="input-name"
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="e.g. John Doe"
                      className="w-full text-sm px-3.5 py-2 bg-neutral-50 border border-neutral-300 rounded-lg focus:outline-neutral-900"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-neutral-700 mb-1">I am a...</label>
                      <select
                        id="select-role"
                        value={role}
                        onChange={(e) => setRole(e.target.value as 'driver' | 'passenger')}
                        className="w-full text-sm px-3.5 py-2 bg-neutral-50 border border-neutral-300 rounded-lg focus:outline-neutral-900"
                      >
                        <option value="passenger">Passenger</option>
                        <option value="driver">Rideshare Driver</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-neutral-700 mb-1">Phone Number</label>
                      <input
                        id="input-phone"
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+1 (555) 000-0000"
                        className="w-full text-sm px-3.5 py-2 bg-neutral-50 border border-neutral-300 rounded-lg focus:outline-neutral-900"
                      />
                    </div>
                  </div>

                  {role === 'driver' && (
                    <div className="grid grid-cols-2 gap-3 p-3 bg-neutral-50 rounded-lg border border-neutral-200 animate-fadeIn">
                      <div>
                        <label className="block text-xs font-semibold text-neutral-700 mb-1">Car Model & Color</label>
                        <input
                          id="input-carmodel"
                          type="text"
                          required
                          value={carModel}
                          onChange={(e) => setCarModel(e.target.value)}
                          placeholder="e.g. Toyota Camry (Black)"
                          className="w-full text-xs px-2.5 py-1.5 bg-white border border-neutral-300 rounded-md focus:outline-neutral-900"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-neutral-700 mb-1">License Plate No.</label>
                        <input
                          id="input-carplate"
                          type="text"
                          required
                          value={carPlate}
                          onChange={(e) => setCarPlate(e.target.value)}
                          placeholder="e.g. TX-99B7"
                          className="w-full text-xs px-2.5 py-1.5 bg-white border border-neutral-300 rounded-md focus:outline-neutral-900"
                        />
                      </div>
                    </div>
                  )}
                </>
              )}

              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">Email Address</label>
                <input
                  id="input-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full text-sm px-3.5 py-2 bg-neutral-50 border border-neutral-300 rounded-lg focus:outline-neutral-900"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">Password</label>
                <input
                  id="input-password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  className="w-full text-sm px-3.5 py-2 bg-neutral-50 border border-neutral-300 rounded-lg focus:outline-neutral-900"
                />
              </div>

              <button
                id="btn-auth-submit"
                type="submit"
                className="w-full text-sm bg-neutral-900 hover:bg-neutral-800 text-white font-semibold py-2.5 rounded-lg mt-2 transition-all"
              >
                {isSignMode === 'signin' ? 'Sign In Now' : 'Complete Registration'}
              </button>
            </form>

            <div className="text-center mt-4">
              <button
                id="btn-toggle-auth-mode"
                onClick={() => {
                  setIsSignMode(isSignMode === 'signin' ? 'signup' : 'signin');
                  setError('');
                }}
                className="text-xs text-neutral-600 hover:underline"
              >
                {isSignMode === 'signin' ? "Don't have an account? Sign up" : "Already have an account? Sign in"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
