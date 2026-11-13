interface ErrorResponsePayload {
  message?: string;
  error?: string;
}

interface HttpLikeError {
  response?: {
    data?: ErrorResponsePayload;
  };
  message?: string;
}

/**
 * Extracts a human-readable error message from Axios errors, Error instances, or unknown values.
 */
export function getErrorMessage(
  err: unknown,
  fallback = "Something went wrong"
): string {
  if (typeof err === "string" && err.trim()) {
    return err;
  }

  if (err && typeof err === "object") {
    const httpErr = err as HttpLikeError;
    const apiMessage = httpErr.response?.data?.message || httpErr.response?.data?.error;
    if (typeof apiMessage === "string" && apiMessage.trim()) {
      return apiMessage;
    }
    if (err instanceof Error && err.message.trim()) {
      return err.message;
    }
    if (typeof httpErr.message === "string" && httpErr.message.trim()) {
      return httpErr.message;
    }
  }

  return fallback;
}
