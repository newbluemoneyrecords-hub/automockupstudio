/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { ApiKeyGuard } from './components/ApiKeyGuard';
import { AutoStudio } from './components/AutoStudio';

export default function App() {
  return (
    <ApiKeyGuard>
      <AutoStudio />
    </ApiKeyGuard>
  );
}
