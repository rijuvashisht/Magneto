import Hero from "@/components/landing/Hero";
import HowItWorks from "@/components/landing/HowItWorks";
import Features from "@/components/landing/Features";
import CliDemo from "@/components/landing/CliDemo";
import Architecture from "@/components/landing/Architecture";
import GetStarted from "@/components/landing/GetStarted";
import Footer from "@/components/landing/Footer";
import MagneticField from "@/components/landing/MagneticField";

export default function Home() {
  return (
    <main className="relative">
      {/* Magnetic field background - covers full page */}
      <MagneticField />
      
      {/* All content sections with higher z-index */}
      <div className="relative z-10">
        <Hero />
        <HowItWorks />
        <Features />
        <CliDemo />
        <Architecture />
        <GetStarted />
        
        {/* Multi-Agent Showcase Link */}
        <section className="py-16 px-4 sm:px-6 lg:px-8 text-center">
          <div className="max-w-4xl mx-auto">
            <h2 className="text-3xl font-bold text-white mb-4">
              🤖 Explore Multi-Agent Features
            </h2>
            <p className="text-gray-300 mb-6">
              See how Magneto's cost-effective AI agent orchestration works
            </p>
            <a
              href="/agents"
              className="inline-flex items-center px-6 py-3 border border-transparent text-base font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700 transition-colors"
            >
              View Agent Showcase →
            </a>
          </div>
        </section>
        
        <Footer />
      </div>
    </main>
  );
}
