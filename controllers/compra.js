'use strict'
const mysqlConnection = require('../database/db.js');

const controller = {
    //--Registrar una nueva compra--//
    save: (req, res) => {
		//-- Recoger los parámetros de la petición
		const params = req.body;
        const dataProducts = params.detCompra;
		
        //-- Crear objeto de compra
        const {fccp_subtotal, fccp_isv, fccp_total, fccp_estado, fccp_tipo, fccp_tipo_pago, fcoc_id, fcpv_id, fcus_id} = params;

        const query = `
            INSERT INTO fc_compras (fccp_fecha, fccp_subtotal, fccp_isv, fccp_total, fccp_estado, fccp_tipo, fccp_tipo_pago, fccp_fecha_mod, fcoc_id, fcpv_id, fcus_id) VALUES (DATE_SUB(NOW(), INTERVAL 6 HOUR), ?, ?, ?, ?, ?, ?, DATE_SUB(NOW(), INTERVAL 6 HOUR), ?, ?, ?);
        `;
        const queryk = `
                INSERT INTO fc_kardex (fckx_tipo, fckx_signo, fckx_fecha, fckx_cantidad, fckx_precio_costo, fckx_precio_venta, fckx_id_trc, fckx_fecha_mod, fcpr_id, fcal_id, fcus_id) VALUES (?, ?, DATE_SUB(NOW(), INTERVAL 6 HOUR), ?, ?, ?, ?, DATE_SUB(NOW(), INTERVAL 6 HOUR), ?, ?, ?);
            `;
        mysqlConnection.query(query, [fccp_subtotal, fccp_isv, fccp_total, fccp_estado, fccp_tipo, fccp_tipo_pago, fcoc_id, fcpv_id, fcus_id], (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al registrar compra!",
                    error: err
                });  
            }
            let insCpra = rows.insertId;
             //--Actualizar estado de orden de compra--//
             mysqlConnection.query("UPDATE fc_orden_compras SET fcoc_estado='Autorizada', fcoc_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR) Where fcoc_id=?;", [fcoc_id], (err, rowsup)=>{
                if(err){
                    return res.status(500).send({
                        status: "Error",
                        message: "Error al actualizar orden de compra!",
                        error: err
                    })  
                }    
                //--Registrar detalle de productos--//
                dataProducts.forEach((detPro) => {
                    mysqlConnection.query("INSERT INTO fc_det_compras (fcdc_cantidad, fcdc_precio, fcdc_preciov, fcdc_importe, fcdc_isv, fcdc_fecha_mod, fcpr_id, fccp_id, fcal_id) VALUES (?, ?, ?, ?, ?, DATE_SUB(NOW(), INTERVAL 6 HOUR), ?, ?, ?);", [detPro.cantidad, detPro.precio, detPro.preciov, detPro.importe, detPro.pisv, detPro.id, insCpra, detPro.idalm], (err, rowsd)=>{
                        if(err){
                            return res.status(500).send({
                                status: "Error",
                                message: "Error al registrar detalle de compra!",
                                error: err
                            }); 
                        }   
                        let insDtCpra = rowsd.insertId;
                        //--Actualizar precio de costo y venta en la tabla productos--
                        mysqlConnection.query("Update fc_productos Set fcpr_precio_costo="+detPro.precio+", fcpr_precio_venta="+detPro.preciov+", fcpr_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR) Where fcpr_id="+detPro.id, (err, rowsd)=>{
                            if(err){
                                return res.status(500).send({
                                    status: "Error",
                                    message: "Error al actualizar precio de costo y venta detalle de compra!",
                                    error: err
                                }); 
                            }   
                            /**Registrar kardex del detalle de la compra */  
                            mysqlConnection.query(queryk, ['Compra', '+', detPro.cantidad, detPro.precio, detPro.preciov, insDtCpra, detPro.id, detPro.idalm, fcus_id], (err, rowsk)=>{
                                if(err){
                                    return res.status(500).send({
                                        status: "Error",
                                        message: "Error al registrar kardex de producto!",
                                        error: err
                                    })  
                                }
                                //** Calcular stock por producto y por almacén */
                                mysqlConnection.query("select SUM(IF(fckx_signo='+', fckx_cantidad, 0)) - SUM(IF(fckx_signo='-', fckx_cantidad, 0)) stock From fc_kardex Where fcpr_id="+detPro.id+" And fckx_cantidad > 0 And fcal_id = "+detPro.idalm+";", (err, rowstk)=>{
                                    if(err){
                                        return res.status(500).send({
                                            status: "Error",
                                            message: "Error al calcular stock por producto y almacén!",
                                            error: err
                                        });  
                                    }
                                    if(rowstk.length > 0){
                                        let vstock = rowstk[0].stock;
                                        // Actualizar stock por almacen y producto //
                                        mysqlConnection.query("Update fc_det_prod_almacen Set fcpa_cantidad=?, fcpa_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR) Where fcpr_id=? and fcal_id=?;", [vstock, detPro.id, detPro.idalm], (err, rowspa)=>{
                                            if(err){
                                                return res.status(500).send({
                                                    status: "Error",
                                                    message: "Error al actualizar stock por producto y almacén!",
                                                    error: err
                                                })  
                                            }
                                        });
                                    }
                                });
                            });
                        });    
                    });
                });
                return res.status(200).send({
                    status: "Success",
                    message: "Se registró la compra correctamente!"
                });  
            });
        });
	},
    //--Actualización de una compra en específico--//
    update: (req, res) => {
		//--Recoger datos del compra
		const params = req.body;
        const dataProducts = params.detCompra;

        //--Comprobar si compra existe en base de datos--//
        mysqlConnection.query("SELECT * FROM fc_compras WHERE fccp_id = "+params.fccp_id+";", (err, shop)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al buscar compra específica!"
                });  
            }
            if (shop.length > 0) {
                //-- Si existe -- //
                //-- Crear objeto de compra
                const {fccp_subtotal, fccp_isv, fccp_total, fccp_estado, fccp_tipo, fccp_tipo_pago, fcus_id, fccp_id} = params;
                const query = `
                    UPDATE fc_compras SET fccp_subtotal=?, fccp_isv=?, fccp_total=?, fccp_estado=?, fccp_tipo=?, fccp_tipo_pago=?, fccp_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR), fccp_usuario_mod=? WHERE fccp_id=?;
                `;
                const queryk = `
                    INSERT INTO fc_kardex (fckx_tipo, fckx_signo, fckx_fecha, fckx_cantidad, fckx_precio_costo, fckx_precio_venta, fckx_id_trc, fckx_fecha_mod, fcpr_id, fcal_id, fcus_id) VALUES (?, ?, DATE_SUB(NOW(), INTERVAL 6 HOUR), ?, ?, ?, ?, DATE_SUB(NOW(), INTERVAL 6 HOUR), ?, ?, ?);
                `;
                //--Actualizar información del compra--//
                mysqlConnection.query(query, [fccp_subtotal, fccp_isv, fccp_total, fccp_estado, fccp_tipo, fccp_tipo_pago, fcus_id, fccp_id], (err, rowsup)=>{
                    if(err){
                        return res.status(500).send({
                            status: "Error",
                            message: "Error al actualizar compra!",
                            error: err
                        })  
                    }
                    //--Eliminar detalle de compra---
                    mysqlConnection.query("Delete From fc_det_compras Where fccp_id="+ fccp_id, (err, drows)=>{
                        if(err){
                            return res.status(500).send({
                                status: "Error",
                                message: "Error al eliminar detalle de compra!",
                                error: err
                            })  
                        }
                        //--Registrar detalle de productos--//
                        dataProducts.forEach((detPro) => {
                            mysqlConnection.query("INSERT INTO fc_det_compras (fcdc_cantidad, fcdc_precio, fcdc_preciov, fcdc_importe, fcdc_isv, fcdc_fecha_mod, fcpr_id, fccp_id, fcal_id) VALUES (?, ?, ?, ?, ?, DATE_SUB(NOW(), INTERVAL 6 HOUR), ?, ?, ?);", [detPro.cantidad, detPro.precio, detPro.preciov, detPro.importe, detPro.fcdc_isv, detPro.id, fccp_id, detPro.idalm], (err, rowsd)=>{
                                if(err){
                                    return res.status(500).send({
                                        status: "Error",
                                        message: "Error al registrar detalle de compra!",
                                        error: err
                                    }); 
                                }
                                let insDtCpra = rowsd.insertId;
                                /**Registrar kardex del detalle de la compra */  
                                mysqlConnection.query(queryk, ['Compra', '+', detPro.cantidad, detPro.precio, detPro.preciov, insDtCpra, detPro.id, detPro.idalm, fcus_id], (err, rowsk)=>{
                                    if(err){
                                        return res.status(500).send({
                                            status: "Error",
                                            message: "Error al registrar kardex de producto!",
                                            error: err
                                        })  
                                    }
                                }); 
                                //** Calcular stock por producto y por almacén */
                                mysqlConnection.query("select fcal_id idalm, (SUM(IF(fckx_signo='+', fckx_cantidad, 0)) - SUM(IF(fckx_signo='-', fckx_cantidad, 0))) stock From fc_kardex Where fcpr_id="+detPro.id+" And fckx_cantidad > 0 Group By fcal_id;", (err, rowstk)=>{
                                    if(err){
                                        return res.status(500).send({
                                            status: "Error",
                                            message: "Error al calcular stock por producto y almacén!",
                                            error: err
                                        })  
                                    }
                                    //--Recorrer totales por almacén--
                                    rowstk.forEach((rowp) => {
                                        // Actualizar stock por almacen y producto //
                                        mysqlConnection.query("Update fc_det_prod_almacen Set fcpa_cantidad=?, fcpa_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR) Where fcpr_id=? and fcal_id=?;", [rowp.stock, detPro.id, rowp.idalm], (err, rowspa)=>{
                                            if(err){
                                                return res.status(500).send({
                                                    status: "Error",
                                                    message: "Error al actualizar stock por producto y almacén!",
                                                    error: err
                                                })  
                                            }
                                        });
                                    });
                                });     
                            });
                        });
                        return res.status(200).send({
                            status: "Success",
                            message: "Se actualizó la compra correctamente!"
                        });
                    });        
                }); 
            }else{
                return res.status(500).send({
                    status: "Empty",
                    message: "La compra "+params.fccp_id+" no está registrada!"
                });  
            }
        });
    },
    //--Información de una compra específica--//
    show: (req, res) => { 
        let idcpra = req.params.id;
        
		mysqlConnection.query("SELECT * FROM fc_compras p INNER JOIN fc_usuarios u On p.fcus_id = u.fcus_id Where p.fccp_id="+idcpra, (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar compra!"
                })  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    shop: rows
                });  
            }else{
                return res.status(200).send({
                    status: "Empty"
                });  
            }     
        })
    },
    //--Información del detalle de una orden de compra específica--// 
    showd: (req, res) => { 
        let idcpra = req.params.id;
        
        mysqlConnection.query("SELECT d.fcpr_id id, p.fcpr_codigo codigo, p.fcpr_nombre nombre, d.fcdc_cantidad cantidad, d.fcdc_precio precio, d.fcdc_preciov preciov, d.fcdc_importe importe, d.fcal_id idalm, a.fcal_nombre almacen, case when d.fcdc_isv='si' then 'ISV' else 'Exento' end isv FROM fc_det_compras d Inner Join fc_productos p On p.fcpr_id=d.fcpr_id Inner Join fc_almacenes a On d.fcal_id=a.fcal_id Where d.fccp_id="+idcpra+" Order by p.fcpr_nombre;", (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar detalle de compra!"
                })  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    shop: rows
                });  
            }else{
                return res.status(200).send({
                    status: "Empty"
                });  
            }     
        })
    },
    //--Información del detalle de una orden de compra específica--// 
    showdt: (req, res) => { 
        let idcpra = req.params.id;
        
        mysqlConnection.query("SELECT p.fcpr_codigo Codigo, p.fcpr_nombre Producto, d.fcdc_cantidad Cantidad, concat('L.', d.fcdc_precio) Precio_Costo, concat('L. ', d.fcdc_preciov) Precio_Venta, concat('L. ', d.fcdc_importe) Importe, a.fcal_nombre Almacen, case when d.fcdc_isv='si' then 'ISV' else 'Exento' end ISV FROM fc_det_compras d Inner Join fc_productos p On p.fcpr_id=d.fcpr_id Inner Join fc_almacenes a On d.fcal_id=a.fcal_id Where d.fccp_id="+idcpra+" Order by p.fcpr_nombre;", (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar detalle de compra!"
                })  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    shop: rows
                });  
            }else{
                return res.status(200).send({
                    status: "Empty"
                });  
            }     
        })
    },
    //--Información del detalle de una orden de compra específica para excel--// 
    showdcp: (req, res) => { 
        let idcpra = req.params.id;
        
        mysqlConnection.query("SELECT d.fccp_id ID_COMPRA, p.fcpr_codigo CODIGO, p.fcpr_nombre PRODUCTO, d.fcdc_cantidad CANTIDAD, d.fcdc_precio PRECIO_COSTO, d.fcdc_preciov PRECIO_VENTA, p.fcpr_desc_linea REBAJA, d.fcdc_importe IMPORTE, a.fcal_nombre ALMACEN, case when d.fcdc_isv='si' then 'ISV' else 'Exento' end ISV FROM fc_det_compras d Inner Join fc_productos p On p.fcpr_id=d.fcpr_id Inner Join fc_almacenes a On d.fcal_id=a.fcal_id Where d.fccp_id="+idcpra+" Order by p.fcpr_nombre;", (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar detalle de compra!"
                })  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    shop: rows
                });  
            }else{
                return res.status(200).send({
                    status: "Empty"
                });  
            }     
        });
    },
    //--Información de una compra por tipo (contado-crédito)--//
    showtp: (req, res) => { 
        let tipo = req.params.tp;
        
		mysqlConnection.query("SELECT * FROM fc_compras p INNER JOIN fc_usuarios u On p.fcus_id = u.fcus_id Where p.fccp_tipo="+tipo+" Order by p.fccp_fecha desc;", (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar compra!"
                })  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    shop: rows
                });  
            }else{
                return res.status(200).send({
                    status: "Empty"
                });  
            }     
        })
    },
    //--Información de todas las compras por rango de fecha--//
    showfh: (req, res) => {
        let fhi = req.params.fi;
        let fhf = req.params.ff;

		mysqlConnection.query("SELECT * FROM fc_compras Where fccp_fecha Between '"+fhi+"' And '"+fhf+"' ORDER BY fccp_fecha limit 20000;", (error, rows)=>{
            if(error){
                console.log(error)
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar compras!"
                })  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    shop: rows
                });   
            }else{
                return res.status(200).send({
                    status: "Success"
                }); 
            }     
        });
    },
    //--Información del total de las compras por rango de fecha--//
    showtfh: (req, res) => {
        let fhi = req.params.fi;
        let fhf = req.params.ff;

        mysqlConnection.query("SELECT sum(fccp_total) total FROM fc_compras Where fccp_fecha Between '"+fhi+"' And '"+fhf+"' ;", (error, rows)=>{
            if(error){
                console.log(error)
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar compras!"
                })  
            }
            let totcpra =0;

            if(rows.length > 0){
                totcpra = rows[0].total;
            }

            return res.status(200).send({
                status: "Success",
                shop: totcpra
            });        
        })
    },
    //--Información de todas las compras registradas--//
    showg: (req, res) => {
        let idsuc = req.params.ids;
		mysqlConnection.query("SELECT c.*, date_format(c.fccp_fecha, '%d/%m/%Y') cfecha, p.fcpv_nombre proveedor, concat('L. ', Format(c.fccp_subtotal,2)) csub, concat('L. ', Format(c.fccp_isv,2)) cisv, concat('L. ', Format(c.fccp_total,2)) ctot FROM fc_compras c Inner Join fc_proveedores p On c.fcpv_id=p.fcpv_id Inner Join fc_usuarios u On c.fcus_id=u.fcus_id Where u.fcsu_id="+idsuc+" ORDER BY c.fccp_fecha desc limit 10000;", (error, rows)=>{
            if(error){
                console.log(error)
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar compras!"
                })  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    shop: rows
                });   
            }else{
                return res.status(200).send({
                    status: "Success"
                }); 
            }       
        })
    },
    //--Listar reporte de cotizaciones de compra--
    showrpct: (req, res) => {
        const params = req.body;
        let query = ``;

        //-- Crear objeto de cotizaciones
        const {estado, proveedor, fcpv_id, idsuc} = params;

        if(estado == "All"){
            //--Cualquier estado
            if(proveedor == "All"){
                //--Todos los proveedores
                query = `Select c.fccc_id ID, DATE_FORMAT(c.fccc_fecha, '%d-%m-%Y')fechaf, c.fccc_fecha FECHA, c.fccc_subtotal SUBTOTAL, c.fccc_isv ISV, c.fccc_total TOTAL, c.fccc_estado ESTADO, p.fcpv_nombre PROVEEDOR From fc_cotiza_compras c Inner Join fc_proveedores p On c.fcpv_id=p.fcpv_id Inner Join fc_usuarios u On c.fcus_id=u.fcus_id Where u.fcsu_id=`+idsuc+` Order By c.fccc_id desc LIMIT 10000;`;
            }else{
                //--Proveedor específico
                query = `Select c.fccc_id ID, DATE_FORMAT(c.fccc_fecha, '%d-%m-%Y')fechaf, c.fccc_fecha FECHA, c.fccc_subtotal SUBTOTAL, c.fccc_isv ISV, c.fccc_total TOTAL, c.fccc_estado ESTADO, p.fcpv_nombre PROVEEDOR 
                From fc_cotiza_compras c Inner Join fc_proveedores p On c.fcpv_id=p.fcpv_id Inner Join fc_usuarios u On c.fcus_id=u.fcus_id Where c.fcpv_id=`+fcpv_id+` and u.fcsu_id=`+idsuc+` Order By c.fccc_id desc LIMIT 10000;`;
            }
        }else if(estado == "Registrada"){
            //--Cotizaciones registradas
            if(proveedor == "All"){
                //--Todos los proveedores
                query = `Select c.fccc_id ID, DATE_FORMAT(c.fccc_fecha, '%d-%m-%Y')fechaf, c.fccc_fecha FECHA, c.fccc_subtotal SUBTOTAL, c.fccc_isv ISV, c.fccc_total TOTAL, c.fccc_estado ESTADO, p.fcpv_nombre PROVEEDOR 
                From fc_cotiza_compras c Inner Join fc_proveedores p On c.fcpv_id=p.fcpv_id Inner Join fc_usuarios u On c.fcus_id=u.fcus_id Where c.fccc_estado='Registrada' and u.fcsu_id=`+idsuc+` Order By c.fccc_id desc LIMIT 10000;`;
            }else{
                //--Proveedor específico
                query = `Select c.fccc_id ID, DATE_FORMAT(c.fccc_fecha, '%d-%m-%Y')fechaf, c.fccc_fecha FECHA, c.fccc_subtotal SUBTOTAL, c.fccc_isv ISV, c.fccc_total TOTAL, c.fccc_estado ESTADO, p.fcpv_nombre PROVEEDOR 
                From fc_cotiza_compras c Inner Join fc_proveedores p On c.fcpv_id=p.fcpv_id Inner Join fc_usuarios u On c.fcus_id=u.fcus_id Where c.fccc_estado='Registrada' and c.fcpv_id=`+fcpv_id+` and u.fcsu_id=`+idsuc+` Order By c.fccc_id desc LIMIT 10000;`;
            }
        }else{
            //--Cotizaciones autorizadas
            if(proveedor == "All"){
                //--Todos los proveedores
                query = `Select c.fccc_id ID, DATE_FORMAT(c.fccc_fecha, '%d-%m-%Y')fechaf, c.fccc_fecha FECHA, c.fccc_subtotal SUBTOTAL, c.fccc_isv ISV, c.fccc_total TOTAL, c.fccc_estado ESTADO, p.fcpv_nombre PROVEEDOR 
                From fc_cotiza_compras c Inner Join fc_proveedores p On c.fcpv_id=p.fcpv_id Inner Join fc_usuarios u On c.fcus_id=u.fcus_id Where c.fccc_estado='Autorizada' and u.fcsu_id=`+idsuc+` Order By c.fccc_id desc LIMIT 10000;`;
            }else{
                //--Proveedor específico
                query = `Select c.fccc_id ID, DATE_FORMAT(c.fccc_fecha, '%d-%m-%Y')fechaf, c.fccc_fecha FECHA, c.fccc_subtotal SUBTOTAL, c.fccc_isv ISV, c.fccc_total TOTAL, c.fccc_estado ESTADO, p.fcpv_nombre PROVEEDOR 
                From fc_cotiza_compras c Inner Join fc_proveedores p On c.fcpv_id=p.fcpv_id Inner Join fc_usuarios u On c.fcus_id=u.fcus_id Where c.fccc_estado='Autorizada' and c.fcpv_id=`+fcpv_id+` and u.fcsu_id=`+idsuc+` Order By c.fccc_id desc LIMIT 10000;`;
            }
        }
        mysqlConnection.query(query, (error, rows)=>{
            if(error){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar reporte de cotizaciones!"
                })  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    type: "Ok",
                    cotiza: rows
                }); 
            }else{
                return res.status(200).send({
                    status: "Success",
                    type: "Empty"
                }); 
            }       
        });
    },
    //--Listar reporte de ordenes de compra--
    showrpoc: (req, res) => {
        const params = req.body;
        let query = ``;

        //-- Crear objeto de ordenes
        const {estado, proveedor, fcpv_id, idsuc} = params;

        if(estado == "All"){
            //--Cualquier estado
            if(proveedor == "All"){
                //--Todos los proveedores
                query = `Select o.fcoc_id ID, DATE_FORMAT(o.fcoc_fecha, '%d-%m-%Y') fechaf, o.fcoc_fecha FECHA, o.fcoc_subtotal SUBTOTAL, o.fcoc_isv ISV, o.fcoc_total TOTAL, o.fcoc_estado ESTADO, p.fcpv_nombre PROVEEDOR 
                        From fc_orden_compras o Inner Join fc_proveedores p On o.fcpv_id=p.fcpv_id Inner Join fc_usuarios u On o.fcus_id=u.fcus_id Where u.fcsu_id=`+idsuc+` Order By o.fcoc_id desc LIMIT 10000;`;
            }else{
                //--Proveedor específico
                query = `Select o.fcoc_id ID, DATE_FORMAT(o.fcoc_fecha, '%d-%m-%Y') fechaf, o.fcoc_fecha FECHA, o.fcoc_subtotal SUBTOTAL, o.fcoc_isv ISV, o.fcoc_total TOTAL, o.fcoc_estado ESTADO, p.fcpv_nombre PROVEEDOR 
                        From fc_orden_compras o Inner Join fc_proveedores p On o.fcpv_id=p.fcpv_id Inner Join fc_usuarios u On o.fcus_id=u.fcus_id Where u.fcsu_id=`+idsuc+` and o.fcpv_id=`+fcpv_id+` Order By o.fcoc_id desc LIMIT 10000;`;
            }
        }else if(estado == "Registrada"){
            //--Ordenes registradas
            if(proveedor == "All"){
                //--Todos los proveedores
                query = `Select o.fcoc_id ID, DATE_FORMAT(o.fcoc_fecha, '%d-%m-%Y') fechaf, o.fcoc_fecha FECHA, o.fcoc_subtotal SUBTOTAL, o.fcoc_isv ISV, o.fcoc_total TOTAL, o.fcoc_estado ESTADO, p.fcpv_nombre PROVEEDOR 
                        From fc_orden_compras o Inner Join fc_proveedores p On o.fcpv_id=p.fcpv_id Inner Join fc_usuarios u On o.fcus_id=u.fcus_id Where u.fcsu_id=`+idsuc+` and o.fcoc_estado='Registrada' Order By o.fcoc_id desc LIMIT 10000;`;
            }else{
                //--Proveedor específico
                query = `Select o.fcoc_id ID, DATE_FORMAT(o.fcoc_fecha, '%d-%m-%Y') fechaf, o.fcoc_fecha FECHA, o.fcoc_subtotal SUBTOTAL, o.fcoc_isv ISV, o.fcoc_total TOTAL, o.fcoc_estado ESTADO, p.fcpv_nombre PROVEEDOR 
                        From fc_orden_compras o Inner Join fc_proveedores p On o.fcpv_id=p.fcpv_id Inner Join fc_usuarios u On o.fcus_id=u.fcus_id Where u.fcsu_id=`+idsuc+` and o.fcoc_estado='Registrada' and o.fcpv_id=`+fcpv_id+` Order By o.fcoc_id desc LIMIT 10000;`;
            }
        }else{
            //--Ordenes autorizadas
            if(proveedor == "All"){
                //--Todos los proveedores
                query = `Select o.fcoc_id ID, DATE_FORMAT(o.fcoc_fecha, '%d-%m-%Y') fechaf, o.fcoc_fecha FECHA, o.fcoc_subtotal SUBTOTAL, o.fcoc_isv ISV, o.fcoc_total TOTAL, o.fcoc_estado ESTADO, p.fcpv_nombre PROVEEDOR 
                        From fc_orden_compras o Inner Join fc_proveedores p On o.fcpv_id=p.fcpv_id Inner Join fc_usuarios u On o.fcus_id=u.fcus_id Where u.fcsu_id=`+idsuc+` and o.fcoc_estado='Autorizada' Order By o.fcoc_id desc LIMIT 10000;`;
            }else{
                //--Proveedor específico
                query = `Select o.fcoc_id ID, DATE_FORMAT(o.fcoc_fecha, '%d-%m-%Y') fechaf, o.fcoc_fecha FECHA, o.fcoc_subtotal SUBTOTAL, o.fcoc_isv ISV, o.fcoc_total TOTAL, o.fcoc_estado ESTADO, p.fcpv_nombre PROVEEDOR 
                        From fc_orden_compras o Inner Join fc_proveedores p On o.fcpv_id=p.fcpv_id Inner Join fc_usuarios u On o.fcus_id=u.fcus_id Where u.fcsu_id=`+idsuc+` and o.fcoc_estado='Autorizada' and o.fcpv_id=`+fcpv_id+` Order By o.fcoc_id desc LIMIT 10000;`;
            }
        }
        mysqlConnection.query(query, (error, rows)=>{
            if(error){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar reporte de ordenes!"
                })  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    type: "Ok",
                    orden: rows
                }); 
            }else{
                return res.status(200).send({
                    status: "Success",
                    type: "Empty"
                }); 
            }       
        });
    },
    //--Listar reporte de registro de compra--
    showrpcp: (req, res) => {
        const params = req.body;
        let query = ``;

        //-- Crear objeto de ordenes
        const {tipo, proveedor, fcpv_id, idsuc} = params;

        if(tipo == "All"){
            //--Contado/Crédito
            if(proveedor == "All"){
                //--Todos los proveedores
                query = `Select c.fccp_id ID, DATE_FORMAT(c.fccp_fecha, '%d-%m-%Y') fechaf, c.fccp_fecha FECHA, c.fccp_tipo TIPO, c.fccp_tipo_pago TIPO_PAGO, c.fccp_subtotal SUBTOTAL, c.fccp_isv ISV, c.fccp_total TOTAL, c.fccp_estado ESTADO, p.fcpv_nombre PROVEEDOR 
                      From fc_compras c Inner Join fc_proveedores p On c.fcpv_id=p.fcpv_id Inner Join fc_usuarios u On c.fcus_id=u.fcus_id Where u.fcsu_id=`+idsuc+` Order By c.fccp_id desc LIMIT 10000;`;
            }else{
                //--Proveedor específico
                query = `Select c.fccp_id ID, DATE_FORMAT(c.fccp_fecha, '%d-%m-%Y') fechaf, c.fccp_fecha FECHA, c.fccp_tipo TIPO, c.fccp_tipo_pago TIPO_PAGO, c.fccp_subtotal SUBTOTAL, c.fccp_isv ISV, c.fccp_total TOTAL, c.fccp_estado ESTADO, p.fcpv_nombre PROVEEDOR 
                      From fc_compras c Inner Join fc_proveedores p On c.fcpv_id=p.fcpv_id Inner Join fc_usuarios u On c.fcus_id=u.fcus_id Where u.fcsu_id=`+idsuc+` and c.fcpv_id=`+fcpv_id+` Order By c.fccp_id desc LIMIT 10000;`;
               }
        }else if(tipo == "Contado"){
            //--Compras al contado
            if(proveedor == "All"){
                //--Todos los proveedores
                query = `Select c.fccp_id ID, DATE_FORMAT(c.fccp_fecha, '%d-%m-%Y') fechaf, c.fccp_fecha FECHA, c.fccp_tipo TIPO, c.fccp_tipo_pago TIPO_PAGO, c.fccp_subtotal SUBTOTAL, c.fccp_isv ISV, c.fccp_total TOTAL, c.fccp_estado ESTADO, p.fcpv_nombre PROVEEDOR 
                      From fc_compras c Inner Join fc_proveedores p On c.fcpv_id=p.fcpv_id Inner Join fc_usuarios u On c.fcus_id=u.fcus_id Where u.fcsu_id=`+idsuc+` and c.fccp_tipo='Contado' Order By c.fccp_id desc LIMIT 10000;`;
            }else{
                //--Proveedor específico
                query = `Select c.fccp_id ID, DATE_FORMAT(c.fccp_fecha, '%d-%m-%Y') fechaf, c.fccp_fecha FECHA, c.fccp_tipo TIPO, c.fccp_tipo_pago TIPO_PAGO, c.fccp_subtotal SUBTOTAL, c.fccp_isv ISV, c.fccp_total TOTAL, c.fccp_estado ESTADO, p.fcpv_nombre PROVEEDOR 
                      From fc_compras c Inner Join fc_proveedores p On c.fcpv_id=p.fcpv_id Inner Join fc_usuarios u On c.fcus_id=u.fcus_id Where u.fcsu_id=`+idsuc+` and c.fccp_tipo='Contado' and c.fcpv_id=`+fcpv_id+` Order By c.fccp_id desc LIMIT 10000;`;
            }
        }else{
            //--Compras al crédito
            if(proveedor == "All"){
                //--Todos los proveedores
                query = `Select c.fccp_id ID, DATE_FORMAT(c.fccp_fecha, '%d-%m-%Y') fechaf, c.fccp_fecha FECHA, c.fccp_tipo TIPO, c.fccp_tipo_pago TIPO_PAGO, c.fccp_subtotal SUBTOTAL, c.fccp_isv ISV, c.fccp_total TOTAL, c.fccp_estado ESTADO, p.fcpv_nombre PROVEEDOR 
                      From fc_compras c Inner Join fc_proveedores p On c.fcpv_id=p.fcpv_id Inner Join fc_usuarios u On c.fcus_id=u.fcus_id Where u.fcsu_id=`+idsuc+` and c.fccp_tipo='Credito' Order By c.fccp_id desc LIMIT 10000;`;
            }else{
                //--Proveedor específico
                query = `Select c.fccp_id ID, DATE_FORMAT(c.fccp_fecha, '%d-%m-%Y') fechaf, c.fccp_fecha FECHA, c.fccp_tipo TIPO, c.fccp_tipo_pago TIPO_PAGO, c.fccp_subtotal SUBTOTAL, c.fccp_isv ISV, c.fccp_total TOTAL, c.fccp_estado ESTADO, p.fcpv_nombre PROVEEDOR 
                      From fc_compras c Inner Join fc_proveedores p On c.fcpv_id=p.fcpv_id Inner Join fc_usuarios u On c.fcus_id=u.fcus_id Where u.fcsu_id=`+idsuc+` and c.fccp_tipo='Credito' and c.fcpv_id=`+fcpv_id+` Order By c.fccp_id desc LIMIT 10000;`;
            }
        }
        mysqlConnection.query(query, (error, rows)=>{
            if(error){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar reporte de compras!"
                })  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    type: "Ok",
                    compra: rows
                }); 
            }else{
                return res.status(200).send({
                    status: "Success",
                    type: "Empty"
                }); 
            }       
        });
    },
    //--Detalle de un registro de compra para reporte en excel
    showdc: (req, res)=>{
        let idcp = req.params.id;
        let query = `Select c.fccp_id ID, DATE_FORMAT(c.fccp_fecha,'%d/%m/%Y') FECHA, c.fccp_subtotal SUBTOTAL, c.fccp_isv ISV, c.fccp_total TOTAL, c.fccp_estado ESTADO, 
        p.fcpv_nombre PROVEEDOR, r.fcpr_codigo CODIGO, r.fcpr_nombre PRODUCTO, d.fcdc_cantidad CANTIDAD, d.fcdc_precio PRECIO_COSTO, d.fcdc_preciov PRECIO_VENTA, 
        d.fcdc_importe IMPORTE, a.fcal_nombre ALMACEN From fc_compras c Inner Join fc_det_compras d On c.fccp_id=d.fccp_id Inner Join fc_proveedores p On c.fcpv_id=p.fcpv_id
         Inner Join fc_productos r On d.fcpr_id=r.fcpr_id Inner Join fc_almacenes a On a.fcal_id=d.fcal_id Where c.fccp_id = `+idcp+` Order By r.fcpr_nombre;`;
        mysqlConnection.query(query, (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar detalle de registro de compra!"
                })  
            }
            
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    cpra: rows
                });  
            }else{
                return res.status(200).send({
                    status: "Empty"
                });  
            }     
        });
    },
    showrpfcc: (req, res) => {
		//-- Recoger los parámetros de la petición
		const params = req.body;
        const {filtro, fechai, fechaf, fcpv_id} = params;
        let query="";

        if(filtro == "All"){
            /**Todas las compras al crédito */
            query = "Select c.fccp_id ID, c.fccp_fecha FECHA, concat('L. ', FORMAT(c.fccp_subtotal,2)) csub, concat('L. ', FORMAT(c.fccp_isv,2)) cisv, concat('L. ', FORMAT(c.fccp_total,2)) ctot, c.fccp_subtotal SUBTOTAL, c.fccp_isv ISV, c.fccp_total TOTAL, p.fcpv_nombre PROVEEDOR From fc_compras c Inner Join fc_proveedores p On c.fcpv_id = p.fcpv_id Where Date(c.fccp_fecha) Between Date('"+fechai+"') And  Date('"+fechaf+"') And c.fccp_tipo = 'Crédito' and c.fccp_fecha_pago_credito Is Null Order By c.fccp_fecha, c.fcpv_id;";
        }else{
            /**Compras de un proveedor específico */
            query = "Select c.fccp_id ID, c.fccp_fecha FECHA, concat('L. ', FORMAT(c.fccp_subtotal,2)) csub, concat('L. ', FORMAT(c.fccp_isv,2)) cisv, concat('L. ', FORMAT(c.fccp_total,2)) ctot, c.fccp_subtotal SUBTOTAL, c.fccp_isv ISV, c.fccp_total TOTAL, p.fcpv_nombre PROVEEDOR From fc_compras c Inner Join fc_proveedores p On c.fcpv_id = p.fcpv_id Where Date(c.fccp_fecha) Between Date('"+fechai+"') And  Date('"+fechaf+"') And c.fcpv_id = "+fcpv_id+" And c.fccp_tipo = 'Crédito' and c.fccp_fecha_pago_credito Is Null Order By c.fccp_fecha, c.fcpv_id;";
        }


        mysqlConnection.query(query, (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al consultar factura de compra al crédito!",
                    error: err
                });  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    type: "Ok",
                    vtacpra: rows
                });
            }else{
                return res.status(200).send({
                    status: "Success",
                    type: "Empty"
                }); 
            }
        });
    },
    /**Liquidar una factura de compra específica */
    updcpracr: (req, res)=>{
        let idfc = req.params.id;

        mysqlConnection.query("Update fc_compras Set fccp_fecha_pago_credito=DATE_SUB(NOW(), INTERVAL 6 HOUR) Where fccp_id="+idfc+";", (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al liquidar factura de compra al crédito!",
                    error: err
                }); 
            }
            return res.status(200).send({
                status: "Success",
                message: "Factura de compra se liquidó correctamente"
            });
        });
    }
}

module.exports = controller;