import { StatusMessage } from "@/components/shell/StatusMessage";

/** Child mode "not found": no technical words, nothing to read aloud, Home is in the header. */
export default function ChildNotFound() {
  return (
    <StatusMessage title="Oops! Nothing here" variant="child" actions={null}>
      Tap Home to keep playing.
    </StatusMessage>
  );
}
