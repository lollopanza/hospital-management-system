/**
 * Simple Logger - No external dependencies
 * Utilizzo: logger.info(), logger.error(), logger.warn(), logger.debug()
 */

type LogLevel = 'debug' | 'info' | 'warn' | 'error';

class SimpleLogger {
  private getTimestamp(): string {
    return new Date().toLocaleString('it-IT');
  }

  private formatError(error: any): string {
    if (error instanceof Error) {
      return JSON.stringify({
        name: error.name,
        message: error.message,
        code: (error as any).code,
        stack: error.stack
      }, null, 2);
    }
    return JSON.stringify(error, null, 2);
  }

  private formatMessage(level: LogLevel, message: string, data?: any): string {
    const timestamp = this.getTimestamp();
    const levelStr = level.toUpperCase().padEnd(5);
    const msg = `[${timestamp}] [${levelStr}] ${message}`;
    
    if (data) {
      const formattedData = data instanceof Error 
        ? this.formatError(data)
        : JSON.stringify(data, null, 2);
      return `${msg}\n${formattedData}`;
    }
    return msg;
  }

  debug(message: string, data?: any): void {
    console.log(this.formatMessage('debug', message, data));
  }

  info(message: string, data?: any): void {
    console.log(this.formatMessage('info', message, data));
  }

  warn(message: string, data?: any): void {
    console.warn(this.formatMessage('warn', message, data));
  }

  error(message: string, data?: any): void {
    console.error(this.formatMessage('error', message, data));
  }
}

export const logger = new SimpleLogger();

export default logger;