import express, {Response} from "express";
import {JwtAuth} from "../middlewares/jwtMiddleware"
import connectToDatabase from "../db_connect";
import {AuthRequest} from "../classes/AuthRequest";
import {UserInterface} from "../interfaces/UserInterface";
import AccountsDatabase from "../classes/AccountsDatabase";
import {sanitizeMiddleware} from "../middlewares/sanitizeMiddleware";
import Helper from "../classes/Helper";
import moment from "moment";

const router = express.Router()

async function getDb(): Promise<AccountsDatabase> {
    const database = await connectToDatabase()
    return new AccountsDatabase(database);
}

router.get('/', JwtAuth, async (req: AuthRequest, res: Response) => {
    let db: AccountsDatabase = await getDb();
    let search = '';
    let type = ''
    let str_tmstmp = moment().startOf('month').unix()
    let end_tmstmp = moment().unix()
    if (req.body != undefined) {
        if (req.body.search != undefined) {
            search = new Helper().sanitaze(req.body.search, 'string');
            if (search == null) {
                search = '';
            }
        }
        if (req.body.type != undefined) {
            type = new Helper().sanitaze(req.body.type, 'string');
            if (type == null || type == '') {
                type = 'all';
            }
        }
        if (req.body.start_timestamp != undefined && req.body.end_timestamp != undefined) {
            let strt_tmp = new Helper().sanitaze(req.body.start_timestamp, 'number');
            let end_tmp = new Helper().sanitaze(req.body.end_timestamp, 'number');

            if (strt_tmp != null && end_tmp != null) {
                if (strt_tmp <= 0) {
                    res.status(400).send({"message": "Start cant less or equal to 0"})
                }
                if (end_tmp <= 0) {
                    res.status(400).send({"message": "Start cant less or equal to 0"})
                }
                if (end_tmp <= str_tmstmp) {
                    res.status(400).send({"message": "Start cant be greater than end"})
                }
                str_tmstmp = strt_tmp
                end_tmstmp = end_tmp
            }
        }
    }
    let sql_res = await db.getLastTransfersForAllAccounts(req.user as UserInterface, search, str_tmstmp, end_tmstmp, type)
    res.send(sql_res);
})
router.get('/:acc_id', JwtAuth, async (req: AuthRequest, res: Response) => {
    const account_id = new Helper().sanitaze(req.params.acc_id, 'number')
    if (account_id == null) {
        res.status(400).send({
            message: 'Bad data'
        })
    }
    let search = '';
    let type = ''
    let str_tmstmp = moment().startOf('month').unix()
    let end_tmstmp = moment().unix()
    if (req.body != undefined) {
        if (req.body.search != undefined) {
            search = new Helper().sanitaze(req.body.search, 'string');
            if (search == null) {
                search = '';
            }
        }
        if (req.body.type != undefined) {
            type = new Helper().sanitaze(req.body.type, 'string');
            if (type == null || type == '') {
                type = 'all';
            }
        }
        if (req.body.start_timestamp != undefined && req.body.end_timestamp != undefined) {
            let strt_tmp = new Helper().sanitaze(req.body.start_timestamp, 'number');
            let end_tmp = new Helper().sanitaze(req.body.end_timestamp, 'number');

            if (strt_tmp != null && end_tmp != null) {
                if (strt_tmp <= 0) {
                    res.status(400).send({"message": "Start cant less or equal to 0"})
                }
                if (end_tmp <= 0) {
                    res.status(400).send({"message": "Start cant less or equal to 0"})
                }
                if (end_tmp <= str_tmstmp) {
                    res.status(400).send({"message": "Start cant be greater than end"})
                }
                str_tmstmp = strt_tmp
                end_tmstmp = end_tmp
            }
        }
    }
    let db: AccountsDatabase = await getDb();
    try {
        const resp = await db.getLastTransferForAccount(req.user as UserInterface, account_id, search, str_tmstmp, end_tmstmp, type)
        res.send(resp)
    } catch (e) {
        res.status(400).send({
            message: 'Wrong account id'
        })
    }
})
router.post('/:acc_id/send', JwtAuth, sanitizeMiddleware({
    "receiver": "number",
    "sum": 'float',
    'note': 'string',
    'category': 'number'
}), async (req: AuthRequest, res: Response) => {
    let db: AccountsDatabase = await getDb();
    const account_id = new Helper().sanitaze(req.params.acc_id, 'number')
    if (account_id == null) {
        res.status(400).send({
            message: 'Bad data'
        })
    }
    const {receiver, sum, note, category} = req.body;
    const data = await db.makeTransfer(req.user as UserInterface, account_id, receiver, sum, note, category)
    res.send(data)
})
router.post('/:acc_id/withdraw', JwtAuth, sanitizeMiddleware({
    "sum": 'float'
}), async (req: AuthRequest, res: Response) => {
    let db: AccountsDatabase = await getDb();
    const account_id = new Helper().sanitaze(req.params.acc_id, 'number')
    if (account_id == null) {
        res.status(400).send({
            message: 'Bad data'
        })
    }
    const {sum} = req.body;
    const data = await db.withdrawCash(req.user as UserInterface, account_id, sum)
    res.send(data)
})
router.post('/:acc_id/deposit', JwtAuth, sanitizeMiddleware({
    "sum": 'float'
}), async (req: AuthRequest, res: Response) => {
    let db: AccountsDatabase = await getDb();
    const account_id = new Helper().sanitaze(req.params.acc_id, 'number')
    if (account_id == null) {
        res.status(400).send({
            message: 'Bad data'
        })
    }
    const {sum} = req.body;
    const data = await db.depositCash(req.user as UserInterface, account_id, sum)
    res.send(data)
})
router.post('/getTransactionData', JwtAuth, sanitizeMiddleware({
    "transaction_id": "number"
}), async (req: AuthRequest, res: Response) => {
    let db: AccountsDatabase = await getDb();
    const {transaction_id} = req.body;
    const data = await db.getExtendedDataOnTransaction(req.user as UserInterface, transaction_id)
    res.send(data)
})

export default router;