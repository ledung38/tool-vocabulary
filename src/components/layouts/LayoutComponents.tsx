import React, { PropsWithChildren } from "react";
import Footer from "@/components/layouts/Footer";
import { Header } from "@/components/layouts/Header";

interface LayoutComponentsProps extends PropsWithChildren {
  fullWidth?: boolean;
}

const LayoutComponents = ({
  children,
  fullWidth = false,
}: LayoutComponentsProps) => {
  return (
    <div className="relative flex min-h-screen flex-col">
      <Header />
      <main
        className={
          fullWidth
            ? "flex-1 w-full"
            : "flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8"
        }
      >
        {children}
      </main>
      <Footer />
    </div>
  );
};

export default LayoutComponents;
