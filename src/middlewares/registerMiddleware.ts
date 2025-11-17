import {Request, Response, NextFunction} from "express";

export function RegisterChecker(req: Request, res: Response, next: NextFunction) {
    let {username, password} = req.body;
    username = username == null ? username : username.trim()
    password = password == null ? password : password.trim()
    if (username == null || username == '') {
        return res.send('Empty username')
    }
    if (password == null || password == '') {
        return res.send('Empty password')
    }
    if (password.length < 8) {
        return res.send('Short password')
    }
    req.body.sanitazed_username = username;
    req.body.sanitazed_password = password;
    next()
}