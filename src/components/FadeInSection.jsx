import { useEffect, useRef, useState } from "react";

export default function FadeInSection({ children }) {
  const [visible, setVisible] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    // Native view timelines follow the scroll in both directions.
    if (CSS.supports("animation-timeline: view()")) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0, rootMargin: "0px 0px -6%" }
    );
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={ref} className={`fade-in-section${visible ? " is-visible" : ""}`}>
      {children}
    </div>
  );
}
