import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { Home, ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function NotFound() {
  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center relative overflow-hidden px-4">
      {/* Background scan line */}
      <div className="absolute inset-0 scan-line pointer-events-none" />

      {/* Animated orbs */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        {[...Array(4)].map((_, i) => (
          <motion.div
            key={i}
            className="absolute rounded-full opacity-5"
            style={{
              width: `${120 + i * 80}px`,
              height: `${120 + i * 80}px`,
              background: i % 2 === 0 ? '#0891b2' : '#f97316',
              left: `${10 + i * 22}%`,
              top: `${10 + i * 15}%`,
            }}
            animate={{ y: [0, -20, 0], x: [0, 10, 0] }}
            transition={{ duration: 5 + i, repeat: Infinity, delay: i * 0.7 }}
          />
        ))}
      </div>

      <motion.div
        initial={{ opacity: 0, y: 40, scale: 0.9 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 200, damping: 20 }}
        className="relative z-10 text-center max-w-md"
      >
        {/* 404 big number */}
        <motion.h1
          className="font-heading font-bold gradient-text select-none"
          style={{ fontSize: 'clamp(80px, 20vw, 160px)', lineHeight: 1 }}
          animate={{ opacity: [0.7, 1, 0.7] }}
          transition={{ duration: 3, repeat: Infinity }}
        >
          404
        </motion.h1>

        <div className="mt-4 mb-2">
          <span className="text-5xl select-none">🏢</span>
        </div>

        <h2 className="font-heading text-2xl font-bold text-foreground mb-3">
          Page Not Found
        </h2>
        <p className="text-muted-foreground font-body text-sm leading-relaxed mb-8">
          The page you're looking for doesn't exist or has been moved.
          Head back to the dashboard to continue managing your zones.
        </p>

        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Button asChild className="gap-2 font-body">
            <Link to="/dashboard">
              <Home className="w-4 h-4" />
              Go to Dashboard
            </Link>
          </Button>
          <Button asChild variant="outline" className="gap-2 font-body">
            <Link to="#" onClick={() => window.history.back()}>
              <ArrowLeft className="w-4 h-4" />
              Go Back
            </Link>
          </Button>
        </div>

        <p className="mt-8 text-xs text-muted-foreground font-body">
          SKY HIGH Business Hub &copy; {new Date().getFullYear()}
        </p>
      </motion.div>
    </div>
  );
}
