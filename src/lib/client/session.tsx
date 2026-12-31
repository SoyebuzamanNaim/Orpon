"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import type { SessionDTO } from "@/contracts";
import { api, ApiRequestError, describeError, resetBrowserSession } from "./api";

type SessionState = {
  session: SessionDTO | null;
  status: "loading" | "authenticated" | "guest" | "error";
  error: string | null;
};
type SessionContextValue = SessionState & {
  refresh: () => Promise<void>;
  activeOrganizationId: string;
  setActiveOrganizationId: (id: string) => void;
};
const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<SessionState>({
    session: null,
    status: "loading",
    error: null,
  });
  const [selectedOrganization, setSelectedOrganization] = useState("");
  const generation = useRef(0);
  const actor = useRef<string | null>(null);
  const refresh = useCallback(() => {
    const current = ++generation.current;
    return api
      .me()
      .then(({ data }) => {
        if (current === generation.current) {
          if (actor.current !== data.userId) resetBrowserSession();
          actor.current = data.userId;
          setState({ session: data, status: "authenticated", error: null });
        }
      })
      .catch((error: unknown) => {
        if (current !== generation.current) return;
        const guest = error instanceof ApiRequestError && error.status === 401;
        setState({
          session: null,
          status: guest ? "guest" : "error",
          error: guest ? null : describeError(error),
        });
      });
  }, []);
  useEffect(() => {
    const clear = () => {
      ++generation.current;
      actor.current = null;
      setState({ session: null, status: "guest", error: null });
      setSelectedOrganization("");
    };
    const revalidate = () => {
      void refresh();
    };
    window.addEventListener("orpon:unauthenticated", clear);
    window.addEventListener("focus", revalidate);
    void refresh();
    return () => {
      window.removeEventListener("orpon:unauthenticated", clear);
      window.removeEventListener("focus", revalidate);
    };
  }, [refresh]);
  const activeMemberships =
    state.session?.memberships.filter(
      (membership) => membership.state === "ACTIVE",
    ) ?? [];
  const activeOrganizationId = activeMemberships.some(
    (membership) => membership.organizationId === selectedOrganization,
  )
    ? selectedOrganization
    : (activeMemberships[0]?.organizationId ?? "");
  return (
    <SessionContext.Provider
      value={{
        ...state,
        refresh,
        activeOrganizationId,
        setActiveOrganizationId: setSelectedOrganization,
      }}
    >
      {children}
    </SessionContext.Provider>
  );
}

export function useSession() {
  const context = useContext(SessionContext);
  if (!context) throw new Error("SessionProvider is required.");
  return context;
}
