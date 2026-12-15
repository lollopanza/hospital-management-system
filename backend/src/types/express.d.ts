/**
 * Estensione Express Request type
 * Permette di aggiungere proprietà custom su req
 */

import { RequestContext } from './index';

declare global {
  namespace Express {
    interface Request {
      /**
       * Contesto utente iniettato da auth middleware
       * Disponibile dopo middlewave auth
       */
      user?: RequestContext;

      /**
       * ID transazione per tracking richiesta
       */
      transactionId?: string;

      /**
       * Timestamp inizio richiesta
       */
      startTime?: number;
    }
  }
}