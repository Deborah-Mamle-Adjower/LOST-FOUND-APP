export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  role: 'driver' | 'passenger' | 'admin';
  phone?: string;
  createdAt: string;
  carModel?: string;
  carPlate?: string;
}

export interface LostItem {
  id: string;
  passengerId: string;
  passengerName: string;
  passengerContact: string;
  title: string;
  description: string;
  category: string;
  dateLost: string;
  timeLost: string;
  locationLost: string;
  carPlateKnown?: string;
  status: 'lost' | 'resolved' | 'cancelled';
  createdAt: string;
  imageUrl?: string;
}

export interface FoundItem {
  id: string;
  driverId: string;
  driverName: string;
  driverContact: string;
  carPlate?: string;
  carModel?: string;
  title: string;
  description: string;
  category: string;
  dateFound: string;
  timeFound: string;
  locationFound: string;
  status: 'found' | 'resolved' | 'cancelled';
  createdAt: string;
  imageUrl?: string;
}

export interface MatchSuggestion {
  id: string;
  lostItemId: string;
  foundItemId: string;
  lostItemTitle: string;
  foundItemTitle: string;
  passengerId: string;
  driverId: string;
  passengerContact?: string;
  driverContact?: string;
  similarityScore: number; // 0 to 100
  matchingReason: string;
  status: 'pending' | 'accepted' | 'rejected';
  createdAt: string;
}
