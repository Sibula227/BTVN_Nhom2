const express = require('express');
const crypto = require('crypto');
const querystring = require('querystring');
const moment = require('moment');
const app = express();

app.set('view engine', 'ejs');
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

// 1. TÀI KHOẢN PUBLIC SANDBOX (Không cần đăng ký)
const vnp_TmnCode = ""; 
const vnp_HashSecret = "";
const vnp_Url = "";

// LƯU Ý: Thay link ngrok hiện tại của bạn vào phần bên dưới
const vnp_ReturnUrl = ""; 

// Hàm sắp xếp object theo thứ tự từ điển
function sortObject(obj) {
    let sorted = {};
    let str = [];
    let key;
    for (key in obj) {
        if (obj.hasOwnProperty(key)) {
            str.push(encodeURIComponent(key));
        }
    }
    str.sort();
    for (key = 0; key < str.length; key++) {
        sorted[str[key]] = encodeURIComponent(obj[str[key]]).replace(/%20/g, "+");
    }
    return sorted;
}

// Giao diện trang chủ
app.get('/', (req, res) => {
    res.render('index');
});
// Logic tạo Payment URL gửi lên VNPAY
app.post('/create_payment_url', (req, res) => {
    let date = new Date();
    let createDate = moment(date).format('YYYYMMDDHHmmss');
    let orderId = moment(date).format('DDHHmmss'); 
    let amount = req.body.amount || 100000; 

    let vnp_Params = {};
    vnp_Params['vnp_Version'] = '2.1.0';
    vnp_Params['vnp_Command'] = 'pay';
    vnp_Params['vnp_TmnCode'] = vnp_TmnCode;
    vnp_Params['vnp_Locale'] = 'vn';
    vnp_Params['vnp_CurrCode'] = 'VND';
    vnp_Params['vnp_TxnRef'] = orderId;
    vnp_Params['vnp_OrderInfo'] = 'Thanh toan don hang test ' + orderId;
    vnp_Params['vnp_OrderType'] = 'other';
    vnp_Params['vnp_Amount'] = amount * 100; 
    vnp_Params['vnp_ReturnUrl'] = vnp_ReturnUrl;
    vnp_Params['vnp_IpAddr'] = '127.0.0.1'; 
    vnp_Params['vnp_CreateDate'] = createDate;

    // Sắp xếp dữ liệu trước khi tạo mã băm
    vnp_Params = sortObject(vnp_Params);

    // IN RA LOG KIỂM TRA
    console.log("\n========== THÔNG TIN VNP_PARAMS ==========");
    console.log(vnp_Params);

    // Tự nối chuỗi dữ liệu chuẩn xác (Sửa lỗi [object Object])
    let signData = Object.entries(vnp_Params).map(([key, val]) => `${key}=${val}`).join('&');
    
    // Tạo chữ ký bảo mật (Secure Hash)
    let hmac = crypto.createHmac("sha512", vnp_HashSecret);
    let signed = hmac.update(Buffer.from(signData, 'utf-8')).digest("hex"); 
    vnp_Params['vnp_SecureHash'] = signed;
    
    // Tạo URL redirect chuẩn xác
    let redirectUrl = vnp_Url + '?' + signData + '&vnp_SecureHash=' + signed;
    
    console.log("\n========== ĐƯỜNG DẪN REDIRECT CHÍNH THỨC ==========");
    console.log(redirectUrl);
    console.log("===================================================\n");

    // Chuyển hướng người dùng sang VNPAY
    res.redirect(redirectUrl);
});

// Xử lý kết quả VNPAY trả về
app.get('/vnpay_return', (req, res) => {
    let vnp_Params = req.query;
    let secureHash = vnp_Params['vnp_SecureHash'];

    delete vnp_Params['vnp_SecureHash'];
    delete vnp_Params['vnp_SecureHashType'];

    vnp_Params = sortObject(vnp_Params);

    // Nối chuỗi để băm (Đã sửa)
    let signData = Object.entries(vnp_Params).map(([key, val]) => `${key}=${val}`).join('&'); 
    
    // Tạo lại chữ ký để so sánh (Đã khôi phục dòng code bị xóa)
    let hmac = crypto.createHmac("sha512", vnp_HashSecret);
    let signed = hmac.update(Buffer.from(signData, 'utf-8')).digest("hex");     

    // Xác thực tính toàn vẹn của dữ liệu bằng mã băm 
    if(secureHash === signed){
        res.render('result', { code: vnp_Params['vnp_ResponseCode'], data: req.query });
    } else {
        res.render('result', { code: '97', data: null }); // Lỗi sai chữ ký
    }
});

app.listen(3000, () => {
    console.log('Server đang chạy tại http://localhost:3000');
});