"use client";

import * as React from "react";

const Context = React.createContext("");
export const UserProvider = Context.Provider;
/** Contul comun al agenției; lead-urile și task-urile noi îi sunt alocate automat. */
export const useUserId = () => React.useContext(Context);
