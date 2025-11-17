import * as jwt from "jsonwebtoken"
import {Response, NextFunction} from "express";
import {AuthRequest} from "../classes/AuthRequest";
import {UserInterface} from "../interfaces/UserInterface";

export function JwtAuth(req: AuthRequest, res: Response, next: NextFunction) {
    const user_token = req.cookies.__USER_TOKEN
    try {
        const secret = process.env.JWT_SECRET;
        if (!secret) {
            return res.status(400).send({
                message: 'ПИШІТЬ ДЕВАМ, .ENV навернувся'
            });
        }
        req.user = jwt.verify(user_token, secret) as UserInterface;
        next();
    } catch (err) {
        res.clearCookie("__USER_TOKEN");
        return res.redirect('/')
    }
}