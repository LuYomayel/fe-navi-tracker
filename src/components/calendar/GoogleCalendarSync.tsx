"use client";

import { useEffect, useState } from "react";
import { useNaviTrackerStore } from "@/store";
import { Button } from "@/components/ui/button";
import { AlertTriangle, Link2, RefreshCw, Unlink } from "lucide-react";
import { ConfirmDialog, useConfirm } from "@/components/ui/confirm-dialog";

function when(iso?: string) {
  if (!iso) return null;
  return new Date(iso).toLocaleString("es", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function GoogleCalendarSync() {
  const {
    googleCalendarStatus,
    fetchGoogleCalendarStatus,
    connectGoogleCalendar,
    disconnectGoogleCalendar,
    syncGoogleCalendar,
  } = useNaviTrackerStore();
  const [syncing, setSyncing] = useState(false);
  const disconnect = useConfirm();

  useEffect(() => {
    fetchGoogleCalendarStatus();
  }, [fetchGoogleCalendarStatus]);

  const status = googleCalendarStatus;
  const connected = status?.connected ?? false;
  const needsReconnect = status?.needsReconnect ?? false;
  const lastSync = when(status?.lastSyncAt);

  const sync = async () => {
    setSyncing(true);
    try {
      await syncGoogleCalendar();
    } finally {
      // El estado trae la hora de la última sync y, si falló, el motivo.
      await fetchGoogleCalendarStatus();
      setSyncing(false);
    }
  };

  return (
    <div className="bg-card rounded-lg border p-4">
      <h3 className="text-sm font-semibold mb-3">Google Calendar</h3>

      {status?.configured === false ? (
        <p className="text-xs text-muted-foreground">
          Este servidor no tiene las credenciales de Google cargadas.
        </p>
      ) : connected ? (
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-sm">
            <div
              className={`w-2 h-2 rounded-full ${
                needsReconnect || status?.lastSyncError ? "bg-warning" : "bg-green-500"
              }`}
            />
            <span
              className={
                needsReconnect
                  ? "font-medium text-warning-foreground dark:text-warning"
                  : "text-green-600 dark:text-green-400 font-medium"
              }
            >
              {needsReconnect ? "Hay que reconectar" : "Conectado"}
            </span>
            <span className="text-xs text-muted-foreground ml-auto">
              {lastSync ? `Última sync: ${lastSync}` : "Todavía sin sincronizar"}
            </span>
          </div>

          {(needsReconnect || status?.lastSyncError) && (
            <div className="flex items-start gap-2 rounded-md bg-warning/16 p-2.5 text-xs">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warning-foreground dark:text-warning" />
              <p>
                {needsReconnect
                  ? "Google venció o revocó el permiso. Tocá Reconectar y aceptá de nuevo."
                  : "La última sincronización falló. Probá de nuevo."}
                <span className="mt-0.5 block break-words text-muted-foreground">
                  {status?.lastSyncError}
                </span>
              </p>
            </div>
          )}

          <div className="flex gap-2">
            {needsReconnect ? (
              <Button size="sm" className="flex-1" onClick={() => connectGoogleCalendar()}>
                <Link2 className="h-3.5 w-3.5 mr-2" />
                Reconectar
              </Button>
            ) : (
              <Button
                variant="outline"
                size="sm"
                className="flex-1"
                disabled={syncing}
                onClick={sync}
              >
                <RefreshCw className={`h-3.5 w-3.5 mr-2 ${syncing ? "animate-spin" : ""}`} />
                {syncing ? "Sincronizando…" : "Sincronizar"}
              </Button>
            )}
            <Button
              variant="outline"
              size="sm"
              className="text-destructive hover:text-destructive"
              onClick={async () => {
                if (await disconnect.confirm()) disconnectGoogleCalendar();
              }}
            >
              <Unlink className="h-3.5 w-3.5 mr-2" />
              Desconectar
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          <p className="text-xs text-muted-foreground">
            Conecta tu Google Calendar para ver tus eventos en la agenda.
          </p>
          <Button
            variant="outline"
            size="sm"
            className="w-full"
            onClick={() => connectGoogleCalendar()}
          >
            <Link2 className="h-3.5 w-3.5 mr-2" />
            Conectar Google Calendar
          </Button>
        </div>
      )}

      <ConfirmDialog
        open={disconnect.open}
        onOpenChange={disconnect.onOpenChange}
        onConfirm={disconnect.onConfirm}
        title="Desconectar Google Calendar?"
        description="Se borran de NaviTracker los eventos importados de Google. En Google no se toca nada, y las fechas de tus objetivos quedan en la agenda."
        confirmLabel="Desconectar"
        destructive
      />
    </div>
  );
}
