import express, {Response} from "express";
import {JwtAuth} from "../middlewares/jwtMiddleware"
import connectToDatabase from "../db_connect";
import {AuthRequest} from "../classes/AuthRequest";
import {UserInterface} from "../interfaces/UserInterface";
import AccountsDatabase from "../classes/AccountsDatabase";
import {sanitizeMiddleware} from "../middlewares/sanitizeMiddleware";

const router = express.Router()

async function getDb(): Promise<AccountsDatabase> {
    const database = await connectToDatabase()
    return new AccountsDatabase(database);
}

router.get('/', JwtAuth, async (req: AuthRequest, res: Response) => {
    let db: AccountsDatabase = await getDb();
    let sql_res = await db.getUserAccounts(req.user as UserInterface)
    res.send(sql_res);
})
router.post('/create', JwtAuth, sanitizeMiddleware({'name': 'string'}), async (req: AuthRequest, res: Response) => {
    let db: AccountsDatabase = await getDb();
    let {name} = req.body;
    res.send(await db.createAccount(req.user as UserInterface, name));
})
router.post('/edit', JwtAuth, sanitizeMiddleware({
    "account_id": "number",
    'new_name': 'string'
}), async (req: AuthRequest, res: Response) => {
    let db: AccountsDatabase = await getDb();
    const {account_id, new_name} = req.body;
    const data = await db.editAccountName(req.user as UserInterface, account_id, new_name)
    res.send(data)
})
router.post('/disableAccount', JwtAuth, sanitizeMiddleware({"account_id": "number"}), async (req: AuthRequest, res: Response) => {
    let db: AccountsDatabase = await getDb();
    let {account_id} = req.body;
    const data = await db.disableAccount(req.user as UserInterface, account_id)
    res.send(data)
})
router.get('/balance',JwtAuth,sanitizeMiddleware({"account_id": "number"}),async (req:AuthRequest,res:Response)=>{
    let db: AccountsDatabase = await getDb();
    let {account_id} = req.body;
    const data = await db.getAccountBalance(req.user as UserInterface, account_id)
    res.send(data)
})


export default router;