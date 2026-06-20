import React, { useState } from 'react';
import { db } from '../firebase';
import { collection, addDoc, doc, updateDoc } from 'firebase/firestore';
import { UserProfile, LostItem } from '../types';
import { MapPin, Calendar, Clock, HelpCircle, FileText, CheckCircle, Car, Image as ImageIcon, Upload, X } from 'lucide-react';

interface LostFormProps {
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

export default function LostForm({ user, onSuccess }: LostFormProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [dateLost, setDateLost] = useState(new Date().toISOString().split('T')[0]);
  const [timeLost, setTimeLost] = useState('');
  const [locationLost, setLocationLost] = useState('');
  const [carPlateKnown, setCarPlateKnown] = useState('');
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
      const lostItemData: Omit<LostItem, 'id'> = {
        passengerId: user.uid,
        passengerName: user.name,
        passengerContact: user.phone || user.email,
        title,
        description,
        category,
        dateLost,
        timeLost: timeLost || "Unknown Time",
        locationLost,
        carPlateKnown: carPlateKnown || "Unknown",
        status: 'lost',
        createdAt: new Date().toISOString(),
        ...(imageUrl ? { imageUrl } : {})
      };

      // Create document in Firestore
      const docRef = await addDoc(collection(db, 'lostItems'), lostItemData);
      // Write the ID back
      await updateDoc(doc(db, 'lostItems', docRef.id), { id: docRef.id });

      setSuccess(true);
      setTitle('');
      setDescription('');
      setCategory(CATEGORIES[0]);
      setLocationLost('');
      setCarPlateKnown('');
      setImageUrl(null);
      setTimeout(() => {
        setSuccess(false);
        onSuccess();
      }, 2000);
    } catch (err) {
      console.error("Error submitting lost item", err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div id="lost-form-card" className="bg-white border border-neutral-200 rounded-xl p-6 shadow-sm">
      <div className="flex items-center gap-2 mb-4">
        <div className="bg-amber-100 text-amber-900 p-2 rounded-lg font-mono text-sm">
          PASSENGER REPORT
        </div>
        <h2 className="text-lg font-bold text-neutral-900">Report a Lost Item</h2>
      </div>

      {success ? (
        <div id="lost-success-alert" className="bg-amber-50 border border-amber-300 rounded-lg p-6 text-center animate-fadeIn">
          <CheckCircle className="w-12 h-12 text-amber-600 mx-auto mb-2" />
          <h3 className="font-bold text-amber-900 text-base">Report Submitted Successfully!</h3>
          <p className="text-xs text-amber-700 mt-1">
            Matching engine is currently analyzing finding reports for potential matches. Please wait.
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
                id="lost-input-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. iPhone 14 Pro Max in red case"
                className="w-full text-sm px-3.5 py-2 bg-neutral-50 border border-neutral-300 rounded-lg focus:outline-neutral-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Category <span className="text-rose-500">*</span>
              </label>
              <select
                id="lost-select-category"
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
              Item Details & Description <span className="text-rose-500">*</span>
            </label>
            <textarea
              id="lost-textarea-desc"
              required
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Provide color, brand, distinct features, and internal serial codes if any. (e.g. Left on the backseat, has a picture of a cat on the wallpaper)."
              className="w-full text-sm px-3.5 py-2 bg-neutral-50 border border-neutral-300 rounded-lg focus:outline-neutral-900"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-neutral-50 p-4 rounded-xl border border-neutral-200">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1 flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-neutral-400" />
                Date Lost <span className="text-rose-500">*</span>
              </label>
              <input
                id="lost-input-date"
                type="date"
                required
                value={dateLost}
                onChange={(e) => setDateLost(e.target.value)}
                className="w-full text-sm px-2.5 py-1.5 bg-white border border-neutral-300 rounded-md focus:outline-neutral-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1 flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-neutral-400" />
                Approx. Time Lost
              </label>
              <input
                id="lost-input-time"
                type="time"
                value={timeLost}
                onChange={(e) => setTimeLost(e.target.value)}
                className="w-full text-sm px-2.5 py-1.5 bg-white border border-neutral-300 rounded-md focus:outline-neutral-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1 flex items-center gap-1">
                <Car className="w-3.5 h-3.5 text-neutral-400" />
                License Plate (If known)
              </label>
              <input
                id="lost-input-plate"
                type="text"
                value={carPlateKnown}
                onChange={(e) => setCarPlateKnown(e.target.value)}
                placeholder="e.g. TX-99B7"
                className="w-full text-sm px-2.5 py-1.5 bg-white border border-neutral-300 rounded-md focus:outline-neutral-900"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1 flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-neutral-400" />
              Route / Location Pick Up & Drop Off Details
            </label>
            <input
              id="lost-input-location"
              type="text"
              value={locationLost}
              onChange={(e) => setLocationLost(e.target.value)}
              placeholder="e.g. Picked up in Downtown Austin, dropped off at Austin Bergstrom Airport."
              className="w-full text-sm px-3.5 py-2 bg-neutral-50 border border-neutral-300 rounded-lg focus:outline-neutral-900"
            />
          </div>

          {/* Image Upload Block */}
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1 flex items-center gap-1.5">
              <ImageIcon className="w-3.5 h-3.5 text-neutral-400" />
              Upload Image of Lost Item (Optional)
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

          <div className="flex justify-between items-center bg-amber-50 border border-amber-200 rounded-lg p-3 text-[11px] text-amber-800">
            <span>Our smart matching engine instantly searches drivers' found item database when you submit.</span>
          </div>

          <button
            id="lost-btn-submit"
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
