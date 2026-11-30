"use client";

import {createContext, useContext, type ReactNode} from "react";

const Deployment = createContext({available: false, origin: ""});

export function CommunityAvailability({available, origin, children}: {
  available: boolean;
  origin: string;
  children: ReactNode;
}) {
  return <Deployment.Provider value={{available, origin}}>{children}</Deployment.Provider>;
}

export function useCommunitySubmissions() {
  return useContext(Deployment).available;
}

export function useSiteOrigin() {
  return useContext(Deployment).origin;
}
