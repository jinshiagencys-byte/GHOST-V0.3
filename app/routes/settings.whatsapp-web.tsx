import {
  actionErrorMessage,
  useActionMutation,
  useActionQuery,
} from "@agent-native/core/client/hooks";
import { useSetPageTitle } from "@agent-native/toolkit/app-shell";
import { useQueryClient } from "@tanstack/react-query";
import {
  IconArrowLeft,
  IconBrandWhatsapp,
  IconCheck,
  IconLoader2,
  IconRefresh,
  IconX,
} from "@tabler/icons-react";
import { QRCodeSVG } from "qrcode.react";
import { useEffect, useState } from "react";
import { Link } from "react-router";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { APP_TITLE } from "@/lib/app-config";
import { cn } from "@/lib/utils";

export function meta() {
  return [{ title: `WhatsApp Web - ${APP_TITLE}` }];
}

function StatusBadge({ status }: { status: string }) {
  const label =
    status === "connected"
      ? "Connected"
      : status === "connecting"
        ? "Connecting"
        : status === "error"
          ? "Error"
          : "Offline";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium",
        status === "connected" &&
          "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
        status === "connecting" &&
          "bg-amber-500/10 text-amber-700 dark:text-amber-400",
        status === "error" && "bg-destructive/10 text-destructive",
        status === "offline" && "bg-muted text-muted-foreground",
      )}
    >
      <span
        className={cn(
          "size-1.5 rounded-full",
          status === "connected" && "bg-emerald-500",
          status === "connecting" && "bg-amber-500",
          status === "error" && "bg-destructive",
          status === "offline" && "bg-muted-foreground",
        )}
      />
      {label}
    </span>
  );
}

export default function WhatsAppWebSettingsRoute() {
  useSetPageTitle("WhatsApp Web");
  const queryClient = useQueryClient();
  const accountQuery = useActionQuery("get-whatsapp-web-account", {});
  const start = useActionMutation("start-whatsapp-web-link");
  const cancel = useActionMutation("cancel-whatsapp-web-link");
  const disconnect = useActionMutation("disconnect-whatsapp-web");

  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [expiresAt, setExpiresAt] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now());
  const [notice, setNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const linkQuery = useActionQuery(
    "get-whatsapp-web-link",
    { attemptId: attemptId ?? "" },
    {
      enabled: Boolean(attemptId),
      refetchInterval: attemptId ? 2_000 : false,
    },
  );

  useEffect(() => {
    if (!expiresAt) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1_000);
    return () => window.clearInterval(timer);
  }, [expiresAt]);

  useEffect(() => {
    if (!attemptId) return;
    const status = linkQuery.data?.status;
    if (status === "connected") {
      setAttemptId(null);
      setQr(null);
      setExpiresAt(null);
      setNotice(null);
      void queryClient.invalidateQueries({ queryKey: ["action"] });
      return;
    }
    if (status === "expired" || status === "cancelled" || status === "error") {
      setAttemptId(null);
      setQr(null);
      setExpiresAt(null);
      setNotice(
        status === "expired"
          ? "The QR code expired. Generate a new one."
          : status === "cancelled"
            ? "Linking was cancelled."
            : (linkQuery.data?.error ?? "Linking failed. Try again."),
      );
    }
  }, [attemptId, linkQuery.data, queryClient]);

  const secondsLeft = expiresAt
    ? Math.max(0, Math.ceil((expiresAt - now) / 1_000))
    : 0;
  const linking = Boolean(attemptId);
  const account = accountQuery.data?.account ?? null;
  const runtime = accountQuery.data?.runtime;
  const runtimeStatus = runtime?.status ?? "offline";

  async function handleStart() {
    setActionError(null);
    setNotice(null);
    try {
      const result = await start.mutateAsync({});
      setAttemptId(result.attemptId);
      setQr(result.qr ?? null);
      setExpiresAt(result.expiresAt);
      setNow(Date.now());
    } catch (error) {
      setActionError(
        actionErrorMessage(error, "Could not start linking the account."),
      );
    }
  }

  async function handleCancel() {
    const current = attemptId;
    setAttemptId(null);
    setQr(null);
    setExpiresAt(null);
    setNotice("Linking was cancelled.");
    if (current) {
      await cancel.mutateAsync({ attemptId: current }).catch(() => undefined);
    }
  }

  async function handleDisconnect() {
    setActionError(null);
    try {
      await disconnect.mutateAsync({});
      setNotice("The account was disconnected.");
      await queryClient.invalidateQueries({ queryKey: ["action"] });
    } catch (error) {
      setActionError(
        actionErrorMessage(error, "Could not disconnect the account."),
      );
    }
  }

  return (
    <div className="mx-auto w-full max-w-3xl p-6">
      <Link
        to="/settings"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <IconArrowLeft className="size-4" />
        Settings
      </Link>

      <header className="mt-5 flex items-start gap-3">
        <div className="rounded-xl bg-emerald-500/10 p-2.5 text-emerald-600 dark:text-emerald-400">
          <IconBrandWhatsapp className="size-6" />
        </div>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            WhatsApp Web
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Link a personal WhatsApp account by scanning a QR code. Direct
            messages and addressed group messages reach the same GHOST agent.
          </p>
        </div>
      </header>

      {actionError ? (
        <p className="mt-4 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
          {actionError}
        </p>
      ) : null}
      {notice ? (
        <p className="mt-4 rounded-lg border border-border bg-muted/40 px-3 py-2 text-sm text-muted-foreground">
          {notice}
        </p>
      ) : null}

      <Card className="mt-6">
        <CardHeader>
          <div className="flex items-center justify-between gap-3">
            <div>
              <CardTitle>Connection</CardTitle>
              <CardDescription>
                The unofficial channel runs on a persistent sidecar. It is
                separate from the official WhatsApp Cloud API channel.
              </CardDescription>
            </div>
            <StatusBadge status={runtimeStatus} />
          </div>
        </CardHeader>
        <CardContent>
          {accountQuery.isLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-4 w-48" />
              <Skeleton className="h-4 w-64" />
            </div>
          ) : account ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
                <div>
                  <p className="text-muted-foreground">Linked number</p>
                  <p className="font-medium">
                    {account.accountJid.split("@")[0]}
                  </p>
                </div>
                <div>
                  <p className="text-muted-foreground">Linked since</p>
                  <p className="font-medium">
                    {new Date(account.createdAt).toLocaleDateString()}
                  </p>
                </div>
              </div>
              {runtime?.lastError ? (
                <p className="text-sm text-destructive">
                  {runtime.lastError}
                </p>
              ) : null}
              <Separator />
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm text-muted-foreground">
                  {runtimeStatus === "connected"
                    ? "GHOST can send and receive messages from this account."
                    : runtimeStatus === "connecting"
                      ? "Waiting for the sidecar to connect."
                      : "The sidecar is not connected. Check that it is running and reachable."}
                </p>
                <Button
                  variant="outline"
                  onClick={() => void handleDisconnect()}
                  disabled={disconnect.isPending}
                >
                  {disconnect.isPending ? (
                    <IconLoader2 className="size-4 animate-spin" />
                  ) : (
                    <IconX className="size-4" />
                  )}
                  Disconnect
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm text-muted-foreground">
                No WhatsApp account is linked yet.
              </p>
              <Button
                onClick={() => void handleStart()}
                disabled={start.isPending || linking}
              >
                {start.isPending ? (
                  <IconLoader2 className="size-4 animate-spin" />
                ) : (
                  <IconBrandWhatsapp className="size-4" />
                )}
                Link WhatsApp
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {linking ? (
        <Card className="mt-6">
          <CardHeader>
            <CardTitle>Scan to link</CardTitle>
            <CardDescription>
              Open WhatsApp, go to Linked devices, then Link a device.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col items-center gap-4">
            {qr ? (
              <div className="rounded-xl bg-white p-4 shadow-sm">
                <QRCodeSVG value={qr} size={224} />
              </div>
            ) : (
              <Skeleton className="size-[256px] rounded-xl" />
            )}
            <p className="text-sm text-muted-foreground">
              {secondsLeft > 0
                ? `This QR code expires in ${secondsLeft}s.`
                : "This QR code has expired."}
            </p>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                onClick={() => void handleCancel()}
                disabled={cancel.isPending}
              >
                {cancel.isPending ? (
                  <IconLoader2 className="size-4 animate-spin" />
                ) : (
                  <IconX className="size-4" />
                )}
                Cancel
              </Button>
              <Button
                onClick={() => void handleStart()}
                disabled={start.isPending}
              >
                {start.isPending ? (
                  <IconLoader2 className="size-4 animate-spin" />
                ) : (
                  <IconRefresh className="size-4" />
                )}
                New QR code
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : runtimeStatus === "connected" ? null : (
        <p className="mt-4 flex items-center gap-2 text-xs text-muted-foreground">
          <IconCheck className="size-3.5" />
          Set WHATSAPP_WEB_SIDECAR_URL and WHATSAPP_WEB_INTERNAL_TOKEN to enable
          this channel.
        </p>
      )}
    </div>
  );
}
