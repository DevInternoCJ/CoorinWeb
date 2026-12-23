const dataSidebar = {
  indice1: [
    {
      id: "1A",
      divider: "Administración",
      dividerIcon: "AdjustmentsHorizontalIcon",
      collapsetoggle: "AdjustmentsHorizontalIcon",
      Menu: [
        {
          subMenus: [
            {
              id: "1AA",
              title: "Campañas",
              icon: "MegaphoneIcon",
            },
            {
              id: "2AA",
              title: "Gespa",
              icon: "DevicePhoneMobileIcon",
              subMenus2: [
                {
                  id: "2AAA",
                  title: "Plantillas Correo",
                  icon: "EnvelopeIcon",
                },
                {
                  id: "3AAA",
                  title: "Frases",
                  icon: "ChatBubbleBottomCenterTextIcon",
                },
              ],
            },
          ],
        },
      ],
    },
  ],
  indice2: [
    {
      id: "1B",
      divider: "Consulta",
      dividerIcon: "ClipboardDocumentListIcon",
      collapsetoggle: "ClipboardDocumentListIcon",
      Menu: [
        {
          subMenus: [
            {
              id: "1BB",
              title: "información",
              icon: "InformationCircleIcon",
              // Sin subMenus2 - abre el carrusel circular con todos los componentes
            },
            {
              id: "2BB",
              title: "Lista negra",
              icon: "NoSymbolIcon",
            },
            {
              id: "3BB",
              title: "Arrepentimientos",
              icon: "ArrowUturnLeftIcon",
            },
          ],
        },
      ],
    },
  ],
  indice3: [
    {
      id: "1C",
      divider: "Procesos",
      dividerIcon: "Cog6ToothIcon",
      collapsetoggle: "Cog6ToothIcon",
      Menu: [
        {
          subMenus: [
            {
              id: "1CC",
              title: "Gespa",
              icon: "DevicePhoneMobileIcon",
              subMenus2: [
                { id: "1CCC", title: "Comentarios", icon: "ChatBubbleLeftRightIcon" },
                 { id: "2CCC", title: "Procesos-Gespa", icon: "WrenchScrewdriverIcon" },
              ],
            },
            {
              id: "2CC",
              title: "Visitas",
              icon: "MapPinIcon",
              subMenus2: [
                { id: "1CCC", title: "Consulta", icon: "MagnifyingGlassCircleIcon" },
                { id: "2CCC", title: "Captura", icon: "CameraIcon" },
                { id: "3CCC", title: "Carga", icon: "InboxArrowDownIcon" },
                { id: "4CCC", title: "Corregir", icon: "PencilSquareIcon" },
                { id: "5CCC", title: "Eliminar", icon: "TrashIcon" },
              ],
            },
            // {
            //   id: "3CC",
            //   title: "Correos",
            //   icon: "UserIcon",
            //   subMenus2: [
            //     { id: "1CCC", title: "Configuración", icon: "EnvelopeIcon" },
            //     {
            //       id: "2CCC",
            //       title: "Envios Ejecutivos",
            //       icon: "BookOpenIcon",
            //     },
            //     {
            //       id: "3CCC",
            //       title: "Carga Conversación",
            //       icon: "BookOpenIcon",
            //     },
            //   ],
            // },
            {
              id: "4CC",
              title: "Accionamientos",
              icon: "StarIcon",
              // Sin subMenus2 - abre el modal directamente
            },
            {
              id: "5CC",
              title: "Gestiones",
              icon: "PhoneIcon",
            },
            { id: "6CC", title: "Supervisor", icon: "UserGroupIcon" },



            // { id: "7CC", title: "Domicilios", icon: "UserIcon" },
            // { id: "8CC", title: "Amex", icon: "UserIcon" },//comentado por que no se usa Menu Procesos Carteras proceso nuevo
            { id: "13CC", title: "Metas", icon: "TrophyIcon" },
            { id: "14CC", title: "Carga de metas", icon: "ArrowUpTrayIcon" },
          ],
        },
      ],
    },
  ],
  indice4: [
    {
      id: "1D",
      divider: "Reportes",
      dividerIcon: "ChartBarIcon",
      collapsetoggle: "ChartBarIcon",
      Menu: [
        {
          subMenus: [
            {
              id: "1DD",
              title: "Productividad",
              icon: "ArrowTrendingUpIcon",
            },
            {
              id: "2DD",
              title: "Reportes al Cliente",
              icon: "DocumentChartBarIcon",
              // subMenus2: [
              //   {
              //     id: "1DDD",
              //     title: "Plantillas-Correo",
              //     icon: "EnvelopeIcon",
              //   },
              //   { id: "2DDD", title: "Catalogos", icon: "BookOpenIcon" },
              // ],
            },
            // Calidad y Auditoría se usarán después: para activarlas, busca su nombre y descomenta en DataSidebar, CoorinDashboard y ayudaModulos.
            // {
            //   id: "3DD",
            //   title: "Calidad",
            //   icon: "ClipboardDocumentCheckIcon",
            // },
            // {
            //   id: "4DD",
            //   title: "Auditoría",
            //   icon: "DocumentMagnifyingGlassIcon",
            // },
            {
              id: "5DD",
              title: "Registro de errores",
              icon: "BugAntIcon",
            },
          ],
        },
      ],
    },
  ],
  indice5: [
    {
      id: "1E",
      divider: "Ayuda",
      dividerIcon: "QuestionMarkCircleIcon",
      collapsetoggle: "QuestionMarkCircleIcon",
      Menu: [
        {
          subMenus: [
            {
              id: "2EE",
              title: "Centro de ayuda",
              icon: "QuestionMarkCircleIcon",
            },
            {
              id: "1EE",
              title: "Versionamiento",
              icon: "TagIcon",
            },
          ],
        },
      ],
    },
  ],
};

export default dataSidebar;
