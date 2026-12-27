import { defineStore } from 'pinia'
import { AppConfig } from '@/config/app'

interface User {
    password: string,
    status: string,
    firstname: string,
    minitial: string,
    lastname: string,
    address: string,
    username: string,
    gmailAddress: string,
}

export const useUserStore = defineStore('user', {
    state: () => ({
        user: null as User | null,
        isAuth: false,
        appUrl: AppConfig.appUrl
    }),

    getters: {
        returnUser: (state) => {
            return state.user;
        },
    },
    actions: {
        async checkifUserAuthenticated() : Promise<boolean> {
            if(!this.isAuth) {
                await this.getPersonalInfo();
            }

            console.log("is auth: ", this.isAuth);
            return this.isAuth;
        },

        async refreshToken() : Promise<boolean> {
            try{

                const res = await fetch(`${this.appUrl}/api/adminAuth/token-refresh`, {
                    method: "Post",
                    credentials: "include",
                    headers: {
                        "Content-type": "application/json"
                    },
                });

                if(res.status === 401) {
                    console.log("Refresh token expired.");
                    return false;
                }

                if(!res.ok) {
                    throw new Error("Something went wrong.");
                }

                const resData = await res.json();
                console.log(resData);
                if(resData['message'] === "success") {
                    return true;
                }

                return false;
            }
            catch(e) {
                console.log(e);
                return false;
            }
        },

        async getPersonalInfo() {
            try{
                const request = () => fetch(`${this.appUrl}/api/admin/return-personal-info`, {
                    method: "Get",
                    credentials: "include",
                    headers: {
                        "Content-type": "application/json"
                    }
                });

                let res = await request();

                if(res.status === 401) {
                    console.log("Access token expired.");
                    const isrefreshed = await this.refreshToken();
                    if(!isrefreshed) {
                        this.isAuth = false;
                        this.user = null;
                        return;
                    }

                    res = await request();
                }

                if(!res.ok) {
                    throw new Error("Something went wrong.")
                }

                const resData = await res.json();
                console.log("Response: ", resData);
                
                if(resData['message'] === "success") {
                    this.user = {
                        username: resData['admin']['username'],
                        password: resData['admin']['password'],
                        gmailAddress: resData['admin']['gmailAddress'],
                        status: resData['admin']['status'],
                        firstname: resData['admin']['firstname'],
                        minitial: resData['admin']['minitial'],
                        lastname: resData['admin']['lastname'],
                        address: resData['admin']['address']
                    };
                    console.log("this user: ", this.user);
                    this.isAuth = true;
                    return;
                }

                this.isAuth = false;
                this.user = null;
            }
            catch(e) {
                console.log(e);
                this.isAuth = false;
                this.user = null;
            }
        }
    }
})