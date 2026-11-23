"use client";

import { useMutation } from "@tanstack/react-query";
import { useState } from "react";

import { Alert, Button, Dialog, PasswordField } from "@/components/ui-parent";
import { describeApiError } from "@/lib/api-error-messages";
import { saveJson } from "@/lib/save-file";
import { isApiError } from "@/services/api-error";
import { apiClient } from "@/services/apiClient";

/**
 * Asks for the password, then saves the parent's data (or one child's) as a JSON file on this
 * device (TKT-070). The password goes in the request body, never in an address. The file is built
 * in the browser from the answer and is not sent anywhere.
 */
export function DownloadDataDialog({
  open,
  onClose,
  title,
  description,
  path,
  filename,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description: string;
  /** The export endpoint, for example `/me/export`. */
  path: string;
  filename: () => string;
}) {
  const [password, setPassword] = useState("");
  const download = useMutation({
    mutationFn: () => apiClient.post<unknown>(path, { password }),
    onSuccess: (data) => {
      saveJson(data, filename());
      setPassword("");
    },
  });
  const wrong = isApiError(download.error) && download.error.code === "INVALID_CREDENTIALS";
  const close = () => {
    setPassword("");
    download.reset();
    onClose();
  };

  return (
    <Dialog
      open={open}
      onClose={close}
      title={title}
      description={description}
      footer={
        <>
          <Button variant="secondary" onClick={close}>
            {download.isSuccess ? "Close" : "Cancel"}
          </Button>
          <Button
            loading={download.isPending}
            disabled={password.length === 0}
            onClick={() => download.mutate()}
          >
            Download
          </Button>
        </>
      }
    >
      {download.isSuccess ? (
        <Alert tone="success" title="Your file has been saved">
          Look in your downloads. It is a plain text file, so keep it somewhere private.
        </Alert>
      ) : null}
      {download.isError && !wrong ? (
        <Alert tone="danger" title={describeApiError(download.error).title}>
          {describeApiError(download.error).message}
        </Alert>
      ) : null}
      <PasswordField
        label="Your password"
        required
        autoComplete="current-password"
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        error={wrong ? "Incorrect password" : undefined}
      />
    </Dialog>
  );
}
