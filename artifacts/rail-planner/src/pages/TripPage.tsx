import { useEffect } from "react";
import { useLocation } from "wouter";

export default function TripPage() {
  const [, setLocation] = useLocation();
  useEffect(() => { setLocation("/#trip-tracker"); }, [setLocation]);
  return null;
}
