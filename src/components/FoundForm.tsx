import React, { useState } from 'react';
import { db } from '../firebase';
import { collection, addDoc, doc, updateDoc } from 'firebase/firestore';
import { UserProfile, FoundItem } from '../types';
import { MapPin, Calendar, Clock, CheckCircle, Car, Image as ImageIcon, Upload, X } from 'lucide-react';

interface FoundFormProps {
  user: UserProfile;
  onSuccess: () => void;
}

const CATEGORIES = [
  "Phones & Electronics",
  "Wallets, Purses & Cash",
  "Keys & Fobs",
  "Baggage, Backpacks & Clothing",
  "ID, Passport & Documents",
  "Glasses & Jewelry",
  "Water Bottles & Flasks",
  "Other Accessories"
];

export default function FoundForm({ user, onSuccess }: FoundFormProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [dateFound, setDateFound] = useState(new Date().toISOString().split('T')[0]);
  const [timeFound, setTimeFound] = useState('');
  const [locationFound, setLocationFound] = useState('Back seat floorboard');
  const [carModel, setCarModel] = useState(user.carModel || '');
  const [carPlate, setCarPlate] = useState(user.carPlate || '');
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);

  const handleFile = (file: File) => {
    if (!file.type.startsWith('image/')) {
      alert('Please select an image file (PNG/JPG).');
      return;
    }
    const reader = new FileReader();
    reader.onloadend = () => {
      setImageUrl(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      handleFile(e.target.files[0]);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFile(e.dataTransfer.files[0]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);

    try {
      const foundItemData: Omit<FoundItem, 'id'> = {
        driverId: user.uid,
        driverName: user.name,
        driverContact: user.phone || user.email,
        title,
        description,
        category,
        dateFound,
        timeFound: timeFound || "Unknown Time",
        locationFound,
        carModel,
        carPlate,
        status: 'found',
        createdAt: new Date().toISOString(),
        ...(imageUrl ? { imageUrl } : {})
      };

      // Create document in Firestore
      const docRef = await addDoc(collection(db, 'foundItems'), foundItemData);
      // Write the ID back
      await updateDoc(doc(db, 'foundItems', docRef.id), { id: docRef.id });

      setSuccess(true);
      setTitle('');
      setDescription('');
      setCategory(CATEGORIES[0]);
      setLocationFound('Back seat floorboard');
      setImageUrl(null);
      setTimeout(() => {
        setSuccess(false);
        onSuccess();
      }, 2000);
    } catch (err) {
      console.error("Error submitting found item", err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div id="found-form-card" className="bg-white border border-neutral-200 rounded-xl p-6 shadow-sm">
      <div className="flex items-center gap-2 mb-4">
        <div className="bg-emerald-100 text-emerald-900 p-2 rounded-lg font-mono text-sm">
          DRIVER FOUND REPORT
        </div>
        <h2 className="text-lg font-bold text-neutral-900">Report an Item Found in Car</h2>
      </div>

      {success ? (
        <div id="found-success-alert" className="bg-emerald-50 border border-emerald-300 rounded-lg p-6 text-center animate-fadeIn">
          <CheckCircle className="w-12 h-12 text-emerald-600 mx-auto mb-2" />
          <h3 className="font-bold text-emerald-900 text-base">Item Reported Successfully!</h3>
          <p className="text-xs text-emerald-700 mt-1">
            Matching engine is currently executing to suggest contacts to lost owners.
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Item Title / Name <span className="text-rose-500">*</span>
              </label>
              <input
                id="found-input-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Black slim fossil bi-fold leather wallet"
                className="w-full text-sm px-3.5 py-2 bg-neutral-50 border border-neutral-300 rounded-lg focus:outline-neutral-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Category <span className="text-rose-500">*</span>
              </label>
              <select
                id="found-select-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full text-sm px-3.5 py-2 bg-neutral-50 border border-neutral-300 rounded-lg focus:outline-neutral-900"
              >
                {CATEGORIES.map(cat => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              Where exactly was it found inside the car? <span className="text-rose-500">*</span>
            </label>
            <input
              id="found-input-exact-loc"
              type="text"
              required
              value={locationFound}
              onChange={(e) => setLocationFound(e.target.value)}
              placeholder="e.g. Back seat floorboard behind driver side, passenger door pocket etc."
              className="w-full text-sm px-3.5 py-2 bg-neutral-50 border border-neutral-300 rounded-lg focus:outline-neutral-900"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              Detailed Description & Marks <span className="text-rose-500">*</span>
            </label>
            <textarea
              id="found-textarea-desc"
              required
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. Contains some cards (no cash), credit card name has initial R. Miller. It has a slight leather scratch on front side."
              className="w-full text-sm px-3.5 py-2 bg-neutral-50 border border-neutral-300 rounded-lg focus:outline-neutral-900"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-neutral-50 p-4 rounded-xl border border-neutral-200">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1 flex items-center gap-1">
                <Car className="w-3.5 h-3.5 text-neutral-400" />
                Your Vehicle Model
              </label>
              <input
                id="found-input-carmodel"
                type="text"
                value={carModel}
                onChange={(e) => setCarModel(e.target.value)}
                placeholder="e.g. Toyota Prius (Silver)"
                className="w-full text-xs px-2.5 py-1.5 bg-white border border-neutral-300 rounded-md focus:outline-neutral-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1 flex items-center gap-1">
                <Car className="w-3.5 h-3.5 text-neutral-400" />
                License Plate
              </label>
              <input
                id="found-input-carplate"
                type="text"
                value={carPlate}
                onChange={(e) => setCarPlate(e.target.value)}
                placeholder="e.g. RIDE-991"
                className="w-full text-xs px-2.5 py-1.5 bg-white border border-neutral-300 rounded-md focus:outline-neutral-900"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1 flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-neutral-400" />
                Date Found <span className="text-rose-500">*</span>
              </label>
              <input
                id="found-input-date"
                type="date"
                required
                value={dateFound}
                onChange={(e) => setDateFound(e.target.value)}
                className="w-full text-sm px-2.5 py-1.5 bg-white border border-neutral-300 rounded-md focus:outline-neutral-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1 flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-neutral-400" />
                Approx. Time Found
              </label>
              <input
                id="found-input-time"
                type="time"
                value={timeFound}
                onChange={(e) => setTimeFound(e.target.value)}
                className="w-full text-sm px-2.5 py-1.5 bg-white border border-neutral-300 rounded-md focus:outline-neutral-900"
              />
            </div>
          </div>

          {/* Image Upload Block */}
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1 flex items-center gap-1.5">
              <ImageIcon className="w-3.5 h-3.5 text-neutral-400" />
              Upload Image of Found Item (Optional)
            </label>
            
            <div 
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              className={`border-2 border-dashed rounded-xl p-4 transition-all text-center flex flex-col items-center justify-center cursor-pointer ${
                dragActive 
                  ? 'border-neutral-950 bg-neutral-100' 
                  : imageUrl 
                    ? 'border-neutral-300 bg-white' 
                    : 'border-neutral-300 bg-neutral-50 hover:bg-neutral-100/70'
              }`}
            >
              {imageUrl ? (
                <div className="relative w-full max-w-[200px] mx-auto group">
                  <img 
                    src={imageUrl} 
                    alt="Uploaded item" 
                    className="w-full h-32 object-contain rounded-lg border border-neutral-200 mx-auto"
                    referrerPolicy="no-referrer"
                  />
                  <button
                    type="button"
                    onClick={() => setImageUrl(null)}
                    className="absolute -top-2 -right-2 bg-rose-600 hover:bg-rose-700 text-white rounded-full p-1 shadow-md transition-transform hover:scale-110 flex items-center justify-center"
                    title="Remove Image"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                  <p className="text-[10px] text-neutral-400 mt-2">Ready to submit</p>
                </div>
              ) : (
                <label className="w-full h-full py-4 flex flex-col items-center justify-center cursor-pointer">
                  <Upload className="w-8 h-8 text-neutral-400 mb-2 mx-auto" />
                  <span className="text-xs font-semibold text-neutral-800">Drag & Drop Image here</span>
                  <span className="text-[10px] text-neutral-400 mt-1">or click to browse from device</span>
                  <input 
                    type="file" 
                    accept="image/*" 
                    onChange={handleFileChange} 
                    className="hidden" 
                  />
                </label>
              )}
            </div>
          </div>

          <button
            id="found-btn-submit"
            type="submit"
            disabled={submitting}
            className="w-full bg-neutral-900 hover:bg-neutral-800 text-white font-semibold py-2.5 rounded-lg text-sm transition-all disabled:bg-neutral-300 flex items-center justify-center gap-1.5"
          >
            {submitting ? 'Submitting Report...' : 'Add Report & Scan Matches'}
          </button>
        </form>
      )}
    </div>
  );
}
