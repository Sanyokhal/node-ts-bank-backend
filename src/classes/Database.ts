import {Connection} from "mysql2/promise";

class Database {
    db: Connection;

    constructor(database: Connection) {
        this.db = database
    }
}

export default Database;