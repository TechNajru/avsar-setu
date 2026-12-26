import { createContext, useCallback, useContext, useEffect, useState } from "react";
import api from "../api/axios.js";
import { useAuth } from "./AuthContext.jsx";

const SavedContext = createContext({ enabled: false, isSaved: () => false, toggle: async () => {}, count: 0 });

export const SavedProvider = ({ children }) => {
  const { user } = useAuth();
  const [ids, setIds] = useState(new Set());

  // Load bookmarks whenever the logged-in user changes; clear on logout
  useEffect(() => {
    if (!user) {
      setIds(new Set());
      return;
    }
    api
      .get("/saved/ids")
      .then((res) => setIds(new Set(res.data.ids)))
      .catch(() => {});
  }, [user?._id]);

  const toggle = useCallback(
    async (id) => {
      const wasSaved = ids.has(id);
      // optimistic update, rolled back if the request fails
      setIds((prev) => {
        const next = new Set(prev);
        wasSaved ? next.delete(id) : next.add(id);
        return next;
      });
      try {
        if (wasSaved) await api.delete(`/saved/${id}`);
        else await api.post(`/saved/${id}`);
      } catch {
        setIds((prev) => {
          const next = new Set(prev);
          wasSaved ? next.add(id) : next.delete(id);
          return next;
        });
      }
    },
    [ids]
  );

  return (
    <SavedContext.Provider value={{ enabled: Boolean(user), isSaved: (id) => ids.has(id), toggle, count: ids.size }}>
      {children}
    </SavedContext.Provider>
  );
};

export const useSaved = () => useContext(SavedContext);
