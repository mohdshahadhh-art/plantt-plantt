import React, { useState } from 'react';
import { 
  ArrowRight, 
  Sparkles, 
  Sun, 
  Moon, 
  Leaf, 
  RefreshCw,
  Globe
} from 'lucide-react';
import { playWaterSound, playSuccessSound, playGentleTap } from '../utils/audioUtils';
import { signInWithGoogle } from '../utils/googleAuth';

export default function LoginPage({ onLoginSuccess, isDarkMode, onToggleTheme }) {
  const [authMode, setAuthMode] = useState('login'); // 'login' or 'signup'
  const [email, setEmail] = useState('claire.botanist@gmail.com');
  const [password, setPassword] = useState('••••••••••••');
  const [rememberMe, setRememberMe] = useState(true);
  const [isSigningInGoogle, setIsSigningInGoogle] = useState(false);
  const [googleError, setGoogleError] = useState(null);

  const handleAuthSubmit = (e) => {
    if (e) e.preventDefault();
    playSuccessSound();

    const userData = {
      id: email || 'user-01',
      name: email.split('@')[0] || 'Botanical Caretaker',
      email: email,
      picture: '/default-avatar.jpg',
      role: 'Collection Curator',
      authProvider: email.includes('gmail') ? 'google' : 'email',
      verified: true,
      lastLogin: new Date().toISOString()
    };

    if (rememberMe) {
      localStorage.setItem('chene_user_session_v1', JSON.stringify(userData));
    }

    onLoginSuccess(userData);
  };

  const handleGoogleSignIn = async () => {
    playWaterSound();
    setGoogleError(null);
    setIsSigningInGoogle(true);
    try {
      const user = await signInWithGoogle();
      playSuccessSound();
      onLoginSuccess(user);
    } catch (err) {
      console.warn('Google sign-in result:', err);
      if (err.message === 'POPUP_CLOSED') {
        // User closed the popup, do not show error, just stay ready
        setGoogleError(null);
      } else if (err.message === 'GOOGLE_SDK_NOT_LOADED') {
        setGoogleError('Google Identity SDK is loading. Please retry in a moment.');
      } else {
        setGoogleError(err.message || 'Google sign-in popup could not complete.');
      }
    } finally {
      setIsSigningInGoogle(false);
    }
  };

  const handleGuestLogin = () => {
    playWaterSound();
    setEmail('guest.gardener@chene.com');
    setPassword('welcome');
    setTimeout(() => {
      handleAuthSubmit();
    }, 200);
  };

  return (
    <div className={`min-h-screen ${
      isDarkMode ? 'bg-[#141816] text-[#e8e5dc]' : 'bg-[#faf8f5] text-[#242622]'
    } flex flex-col justify-between transition-colors duration-300 font-sans selection:bg-[#2d5a3f] selection:text-[#faf8f5]`}>
      
      {/* Top Header */}
      <header className={`border-b ${
        isDarkMode ? 'border-[#232a25] bg-[#141816]/90' : 'border-[#e8e4dc] bg-[#faf8f5]/90'
      } backdrop-blur-md px-4 sm:px-12 py-3.5 sm:py-4 flex items-center justify-between text-xs`}>
        
        {/* Brand */}
        <div className="flex items-center gap-2.5 sm:gap-3">
          <div className="w-8 h-8 rounded-full bg-[#2d5a3f] text-[#faf8f5] flex items-center justify-center font-serif text-sm font-semibold shadow-xs">
            葉
          </div>
          <span className="font-serif text-lg sm:text-xl tracking-[0.25em] font-semibold text-[#1a3324] dark:text-[#74c69d]">
            C H È N E &nbsp; T
          </span>
          <span className="hidden sm:inline-block text-[#b0aa9c]">|</span>
          <span className="hidden sm:inline-block text-xs text-[#706b60] dark:text-[#9ea39a] font-normal tracking-wide">
            Botanical Architecture & Plant Care Studio
          </span>
        </div>

        {/* Right tools */}
        <div className="flex items-center gap-2 sm:gap-4">
          <div className="hidden md:flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#2d5a3f]/10 text-[#2d5a3f] dark:text-[#74c69d] text-[11px] font-medium">
            <span className="w-2 h-2 rounded-full bg-[#2d5a3f] animate-pulse"></span>
            <span>Real-Time Cloud Sync Ready</span>
          </div>

          <button
            onClick={() => {
              playGentleTap();
              onToggleTheme();
            }}
            className={`p-2 rounded-full border transition-colors cursor-pointer ${
              isDarkMode 
                ? 'border-[#2a342d] bg-[#1a201c] text-[#c2ccbf] hover:border-[#447b59]' 
                : 'border-[#dfd8cc] bg-white text-[#525a4f] hover:border-[#2d5a3f]'
            }`}
            title="Toggle Warm Light / Calm Dark mode"
          >
            {isDarkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>

      </header>

      {/* Main Container */}
      <main className="max-w-6xl w-full mx-auto px-4 sm:px-8 py-6 sm:py-12 flex-1 flex flex-col justify-center">
        
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 lg:gap-14 items-center">
          
          {/* ART POSTER DISPLAY */}
          <div className="order-2 lg:order-1 lg:col-span-6">
            
            <div className={`relative border ${
              isDarkMode ? 'border-[#263129] bg-[#161c18]' : 'border-[#e4ded2] bg-[#ffffff]'
            } rounded-3xl p-4 sm:p-8 shadow-xl overflow-hidden group transition-all`}>
              
              {/* Fine architectural guidelines */}
              <div className="absolute top-0 bottom-0 left-20 w-[1px] bg-[#2d5a3f]/10 pointer-events-none hidden sm:block"></div>
              <div className="absolute top-0 bottom-0 right-20 w-[1px] bg-[#2d5a3f]/10 pointer-events-none hidden sm:block"></div>

              {/* Poster Header */}
              <div className="flex items-center justify-between pb-3 sm:pb-4 mb-3 sm:mb-4 border-b border-[#ece7dc] dark:border-[#222a24]">
                <div>
                  <h3 className="font-serif text-xl sm:text-2xl tracking-[0.3em] font-semibold text-[#1a3324] dark:text-[#8bbfa0]">
                    C H È N E &nbsp; T
                  </h3>
                  <p className="text-[10px] sm:text-[11px] text-[#787265] dark:text-[#9ea39a] mt-0.5 tracking-wider uppercase">
                    Architectural Botanical Monograph
                  </p>
                </div>

                <div className="flex items-center gap-1.5 text-xs text-[#2d5a3f] dark:text-[#74c69d] font-serif italic">
                  <span>Nature & Architecture</span>
                </div>
              </div>

              {/* The Poster Artwork Window */}
              <div className="relative h-[280px] sm:h-[380px] w-full rounded-2xl overflow-hidden flex flex-col justify-between border border-[#e8e4dc] dark:border-[#232b25] bg-[#faf8f5] dark:bg-[#111613]">
                
                {/* Vertical Japanese Calligraphy Margins */}
                <div className="absolute top-6 left-3.5 z-20 text-xs font-japanese text-[#4e5e52] dark:text-[#889b8c] vertical-text select-none opacity-80 leading-loose">
                  春草萌生 // 根系深耕水脈循環
                </div>

                <div className="absolute top-6 right-3.5 z-20 text-xs font-japanese text-[#4e5e52] dark:text-[#889b8c] vertical-text select-none opacity-80 leading-loose">
                  自然と調和する暮らし・育成記録
                </div>

                {/* TOP HALF: White Blossom Branches on Verdant Garden Mound */}
                <div className="relative h-[56%] w-full overflow-hidden flex items-end justify-center">
                  <img
                    src="/plants/cherry-blossom.jpg"
                    onError={(e) => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src = '/plants/fallback-plant.svg';
                    }}
                    alt="Blossom branch and garden landscape"
                    className="w-full h-full object-cover filter contrast-105 brightness-95 opacity-90 group-hover:scale-102 transition-transform duration-700"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#1a3324]/50 via-transparent to-transparent"></div>

                  <div className="absolute top-3 left-1/2 -translate-x-1/2 bg-white/90 dark:bg-[#161c18]/90 backdrop-blur-md px-3.5 py-1 rounded-full border border-[#2d5a3f]/20 text-[11px] text-[#1a3324] dark:text-[#8bbfa0] flex items-center gap-1.5 shadow-xs">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#447b59] animate-pulse"></span>
                    <span>Active Spring Bloom // Optimum Vitality</span>
                  </div>
                </div>

                {/* HORIZON WATERLINE */}
                <div className="relative h-[1px] w-full bg-[#2d5a3f]/30 z-10 flex items-center justify-between px-6 text-[10px] text-[#2d5a3f] dark:text-[#74c69d]">
                  <span className="bg-[#faf8f5] dark:bg-[#111613] px-2 -translate-y-1/2 font-serif italic">Waterline Equilibrium</span>
                  <span className="bg-[#faf8f5] dark:bg-[#111613] px-2 -translate-y-1/2 text-[10px]">Natural Moisture Balance</span>
                </div>

                {/* BOTTOM HALF: Layered Emerald & Jade Strata Bars + Suspended Moss Kokedama Orbs */}
                <div className="relative h-[44%] w-full bg-[#f2ede4] dark:bg-[#151c17] p-4 flex flex-col justify-between overflow-hidden">
                  
                  {/* Stepped Horizontal Green Strata Bars */}
                  <div className="space-y-1.5 z-10 w-4/5 max-w-sm mx-auto pt-1">
                    <div className="h-3 rounded-full strata-bar-1 w-full flex items-center justify-between px-2.5 text-[9px] text-white/95 font-medium shadow-xs">
                      <span>Topsoil Layer</span>
                      <span>Hydrated (85%)</span>
                    </div>
                    <div className="h-2.5 rounded-full strata-bar-2 w-11/12 flex items-center justify-between px-2.5 text-[8px] text-white/90">
                      <span>Root Strata</span>
                      <span>Balanced</span>
                    </div>
                    <div className="h-2 rounded-full strata-bar-3 w-4/5"></div>
                    <div className="h-1.5 rounded-full strata-bar-4 w-3/5"></div>
                  </div>

                  {/* Suspended Kokedama Moss Balls */}
                  <div className="absolute bottom-2 left-14 sm:left-20 flex flex-col items-center">
                    <div className="w-[1px] h-12 bg-[#2d5a3f]/40"></div>
                    <div className="w-7 h-7 rounded-full bg-[#2d5a3f] shadow-sm border border-[#659d79] flex items-center justify-center text-[9px] text-[#faf8f5]">
                      苔
                    </div>
                  </div>

                  <div className="absolute bottom-4 left-32 sm:left-40 flex flex-col items-center">
                    <div className="w-[1px] h-16 bg-[#2d5a3f]/30"></div>
                    <div className="w-6 h-6 rounded-full bg-[#447b59] shadow-sm border border-[#8bbfa0] flex items-center justify-center text-[8px] text-[#faf8f5]">
                      玉
                    </div>
                  </div>

                  <div className="absolute bottom-2 right-16 sm:right-24 flex flex-col items-center">
                    <div className="w-[1px] h-14 bg-[#2d5a3f]/40"></div>
                    <div className="w-8 h-8 rounded-full bg-[#1e3f2b] shadow-sm border border-[#659d79] flex items-center justify-center text-[10px] text-[#faf8f5]">
                      草
                    </div>
                  </div>

                  {/* Footnote */}
                  <div className="z-10 flex items-center justify-between text-[11px] text-[#6b665c] dark:text-[#9ea39a] pt-1.5 border-t border-[#dfd8cc] dark:border-[#222b25]">
                    <span>Living Plant Care Companion</span>
                    <span className="font-serif italic text-[#2d5a3f] dark:text-[#8bbfa0]">Atelier de Botanique</span>
                  </div>

                </div>

              </div>

              {/* Bottom Caption */}
              <div className="mt-4 flex items-center justify-between text-xs text-[#6e685c] dark:text-[#9ea39a]">
                <p className="leading-relaxed">
                  Care reminders tailored to every plant's natural rhythms.
                </p>
                <span className="font-serif italic font-medium text-[#2d5a3f] dark:text-[#74c69d]">
                  Est. 2026
                </span>
              </div>

            </div>

          </div>

          {/* SIGN-IN CARD (Prioritized at top on mobile) */}
          <div className="order-1 lg:order-2 lg:col-span-6">
            
            <div className={`border ${
              isDarkMode ? 'border-[#28342c] bg-[#18201a]' : 'border-[#e8e4dc] bg-white'
            } rounded-3xl p-5 sm:p-9 shadow-xl relative`}>
              
              {/* Header */}
              <div className="border-b pb-4 sm:pb-5 mb-5 border-[#eee9df] dark:border-[#263128]">
                <div className="flex items-center justify-between mb-2.5">
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#2d5a3f]/10 text-[#2d5a3f] dark:text-[#74c69d] text-xs font-medium">
                    <Leaf className="w-3.5 h-3.5" />
                    <span>Plant Care Studio</span>
                  </div>

                  <div className="flex items-center gap-1 text-[11px] text-[#2d5a3f] dark:text-[#74c69d] font-medium">
                    <Globe className="w-3 h-3" />
                    <span>Cloud Sync</span>
                  </div>
                </div>

                <h2 className="text-2xl sm:text-3xl font-serif font-bold tracking-tight text-[#1a3324] dark:text-[#faf8f5]">
                  Welcome to Chène
                </h2>
                <p className="text-xs sm:text-sm text-[#666054] dark:text-[#9ea39a] mt-1.5 leading-relaxed">
                  Sign in to view your houseplant collection. Changes sync across all your phones and computers in real-time.
                </p>
              </div>

              {/* GOOGLE AUTH BUTTON */}
              <div className="mb-5 space-y-2.5">
                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  disabled={isSigningInGoogle}
                  className={`w-full py-3 px-4 rounded-xl border flex items-center justify-center gap-3 text-xs sm:text-sm font-semibold transition-all cursor-pointer shadow-xs min-h-[48px] ${
                    isDarkMode 
                      ? 'border-[#2c382f] bg-[#121614] hover:bg-[#1a201c] text-[#faf8f5]' 
                      : 'border-[#ded8cc] bg-white hover:bg-[#faf8f5] text-[#242622]'
                  }`}
                >
                  {isSigningInGoogle ? (
                    <RefreshCw className="w-4 h-4 animate-spin text-[#2d5a3f]" />
                  ) : (
                    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                    </svg>
                  )}
                  <span>{isSigningInGoogle ? 'Connecting to Google...' : 'Continue with Google'}</span>
                </button>

                {googleError && (
                  <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-amber-800 dark:text-amber-200 text-xs flex items-start justify-between gap-2">
                    <p className="leading-relaxed">
                      <strong>Google Notice:</strong> {googleError}
                    </p>
                    <button
                      type="button"
                      onClick={() => setGoogleError(null)}
                      className="text-amber-700 dark:text-amber-300 hover:underline font-bold shrink-0 cursor-pointer"
                    >
                      ✕
                    </button>
                  </div>
                )}

                <div className="relative flex py-1 items-center">
                  <div className="flex-grow border-t border-[#eee9df] dark:border-[#263128]"></div>
                  <span className="flex-shrink mx-3 text-[11px] text-[#878071] dark:text-[#9ea39a] uppercase tracking-wider">
                    Or sign in with email
                  </span>
                  <div className="flex-grow border-t border-[#eee9df] dark:border-[#263128]"></div>
                </div>
              </div>

              {/* Form */}
              <form onSubmit={handleAuthSubmit} className="space-y-3.5">
                
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#524c41] dark:text-[#b4baa7] mb-1.5">
                    Email Address
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="yourname@gmail.com"
                    className={`w-full py-2.5 sm:py-3 px-3.5 rounded-xl border text-base sm:text-sm ${
                      isDarkMode 
                        ? 'bg-[#121614] border-[#2c382f] text-white focus:border-[#74c69d]' 
                        : 'bg-[#faf8f5] border-[#ded8cc] text-[#242622] focus:border-[#2d5a3f]'
                    } focus:outline-none transition-colors shadow-xs`}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#524c41] dark:text-[#b4baa7] mb-1.5">
                    Password
                  </label>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className={`w-full py-2.5 sm:py-3 px-3.5 rounded-xl border text-base sm:text-sm ${
                      isDarkMode 
                        ? 'bg-[#121614] border-[#2c382f] text-white focus:border-[#74c69d]' 
                        : 'bg-[#faf8f5] border-[#ded8cc] text-[#242622] focus:border-[#2d5a3f]'
                    } focus:outline-none transition-colors shadow-xs`}
                  />
                </div>

                <div className="flex items-center justify-between text-xs pt-0.5">
                  <label className="flex items-center gap-2 cursor-pointer select-none text-[#5e584d] dark:text-[#9ea39a]">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="accent-[#2d5a3f] rounded cursor-pointer w-4 h-4"
                    />
                    <span>Keep me signed in</span>
                  </label>

                  <button
                    type="button"
                    onClick={handleGoogleSignIn}
                    className="text-[#2d5a3f] dark:text-[#74c69d] hover:underline font-medium cursor-pointer"
                  >
                    Use Google instead
                  </button>
                </div>

                {/* Submit button */}
                <button
                  type="submit"
                  className="w-full py-3 px-5 bg-[#2d5a3f] hover:bg-[#234731] text-[#faf8f5] font-semibold text-xs sm:text-sm rounded-xl shadow-md transition-all flex items-center justify-center gap-2 group cursor-pointer min-h-[46px]"
                >
                  <span>Sign In to Garden</span>
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </button>

              </form>

              {/* Guest / One-click access */}
              <div className="mt-4 pt-4 border-t border-[#eee9df] dark:border-[#263128] text-center">
                <button
                  type="button"
                  onClick={handleGuestLogin}
                  className={`w-full py-2.5 px-4 rounded-xl border text-xs font-semibold transition-colors cursor-pointer flex items-center justify-center gap-2 min-h-[44px] ${
                    isDarkMode 
                      ? 'border-[#2d3a30] hover:border-[#74c69d] bg-[#121614] text-[#c2ccbf]' 
                      : 'border-[#ded8cc] hover:border-[#2d5a3f] bg-[#faf8f5] text-[#2d5a3f]'
                  }`}
                >
                  <Sparkles className="w-4 h-4 text-[#2d5a3f] dark:text-[#74c69d]" />
                  <span>Explore Demo Plant Collection (1-Click Guest)</span>
                </button>
              </div>

            </div>

          </div>

        </div>

      </main>

      {/* Footer */}
      <footer className={`border-t ${
        isDarkMode ? 'border-[#232a25] text-[#7a8277]' : 'border-[#e8e4dc] text-[#736d62]'
      } py-4 text-xs text-center`}>
        <p>Chène Botanical Atelier • Real-Time Multi-Device Sync & Timely Plant Care</p>
      </footer>

    </div>
  );
}
