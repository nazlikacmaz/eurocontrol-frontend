import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";
import logo from "../assets/logo.svg";
import "./login.css";

export default function Login() {
  const navigate = useNavigate();
  const [mode, setMode] = useState("signin"); // 'signin' | 'signup'
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState("");
  const [showMsg, setShowMsg] = useState(false);
  const [loading, setLoading] = useState(false);
  const [isSignup, setIsSignup] = useState(false);
  const timeoutRef = useRef(null);

  // session varsa direkt dashboard
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) navigate("/dashboard", { replace: true });
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => {
      if (s) navigate("/dashboard", { replace: true });
    });
    return () => sub.subscription.unsubscribe();
  }, [navigate]);

  useEffect(() => {
    if (showMsg) {
      timeoutRef.current = setTimeout(() => { setShowMsg(false); setMsg(""); }, 2500);
    }
    return () => clearTimeout(timeoutRef.current);
  }, [showMsg]);

  const show = (t) => { setMsg(t); setShowMsg(true); };
  const validEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);

  const handleAuth = async () => {

    if (isSignup) {
      if (!validEmail(email) || password.length < 6) {
        show("❌ Geçerli e-posta ve min 6 karakter şifre girin.");
        return;
      }
      setLoading(true);
      try {
        const { error } = await supabase.auth.signUp({
          email, password,
          options: { emailRedirectTo: window.location.origin + "/dashboard" }
        });
        if (error) throw error;
        show("✅ Kayıt başarılı. Lütfen e-postanızı doğrulayın.");
      } catch (e) {
        show("❌ Kayıt sırasında hata.");
      } finally { setLoading(false); }
    } else {

      if (!validEmail(email) || password.length < 6) {
        show("❌ Geçerli e-posta ve min 6 karakter şifre girin.");
        return;
      }
      setLoading(true);
      try {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        // onAuthStateChange yakalayıp /dashboard'a götürüyoruz
      } catch (e) {
        const m = (e?.message || "").toLowerCase();
        if (m.includes("invalid login")) show("❌ E-posta veya şifre hatalı.");
        else if (m.includes("email not confirmed")) show("📧 E-postanızı doğrulayın.");
        else show("❌ Giriş sırasında hata.");
      } finally { setLoading(false); }
    }
  };

  return (
    <div className="login-container">

      <center>
        <img
          src={logo}
          width={200}
          height={200}
          alt="Figa Logo"
          className="logo"
        />
      </center>

      <div className="login-box">


        <label className="label">Email</label>
        <input className="input" type="email" placeholder="you@example.com"
          value={email} onChange={e => setEmail(e.target.value)} disabled={loading} />

        <label className="label">Password</label>
        <input className="input" type="password" placeholder="••••••"
          value={password} onChange={e => setPassword(e.target.value)} disabled={loading} />

        <button
          onClick={handleAuth}
          className="mt-4 w-full py-2 bg-blue-600 text-white rounded hover:bg-blue-700 transition"
        >
          {isSignup ? "Sign Up" : "Sign In"}
        </button>

        <p onClick={() => setIsSignup(!isSignup)} className="toggle-auth">
          {isSignup
            ? "Already have an account? Sign in"
            : "Don't have an account yet? Sign up"}
        </p>
      </div>

      {showMsg && <div className="toast">{msg}</div>}
    </div>
  );
}
